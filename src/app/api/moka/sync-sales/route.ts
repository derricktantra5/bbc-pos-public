import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchMokaItemSales } from "@/lib/mokaApi";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { startDate, endDate } = body;

        if (!startDate || !endDate) {
            return NextResponse.json(
                { error: "startDate and endDate are required (YYYY-MM-DD)" },
                { status: 400 }
            );
        }

        // 1. Check for duplicate sync
        const existingSync = await prisma.stockLedger.findFirst({
            where: {
                transactionType: "MOKA_SALE",
                referenceId: `moka-sync-${startDate}`,
            },
        });

        if (existingSync) {
            return NextResponse.json(
                {
                    error: `Tanggal ${startDate} sudah pernah di-sync. Hapus sync lama dulu jika ingin ulang.`,
                    alreadySynced: true,
                },
                { status: 409 }
            );
        }

        // 2. Fetch item sales from Moka (already aggregated by item)
        const mokaResponse = await fetchMokaItemSales(startDate, endDate);
        const itemSales = mokaResponse.data.item_sales;

        if (!itemSales || itemSales.length === 0) {
            return NextResponse.json({
                message: "Tidak ada penjualan Moka ditemukan.",
                transactionCount: 0,
                totalGross: 0,
                syncedItems: [],
                unmappedItems: [],
                deductions: [],
            });
        }

        // 3. Load all BBC POS products with recipes
        const products = await prisma.product.findMany({
            where: { deletedAt: null },
            include: {
                recipes: {
                    include: {
                        inventoryItem: {
                            select: {
                                id: true,
                                name: true,
                                type: true,
                                unit: true,
                                purchaseUnit: true,
                                unitsPerPkg: true,
                                averageCost: true,
                            },
                        },
                    },
                },
            },
        });

        // Build name lookup (case-insensitive, trimmed)
        const productByName = new Map<string, (typeof products)[0]>();
        for (const p of products) {
            productByName.set(p.name.trim().toLowerCase(), p);
        }

        // 4. Match Moka items to BBC products and calculate deductions
        const unmappedItems: { name: string; quantity: number; category: string; gross: number }[] = [];
        const syncedItems: { mokaName: string; bbcProduct: string; quantity: number; category: string }[] = [];
        const skippedSupplies: string[] = [];

        // Accumulate deductions: inventoryItemId → { totalRecipeQty, item info }
        const deductionMap: Record<
            string,
            {
                totalRecipeQty: number;
                name: string;
                type: string;
                purchaseUnit: string | null;
                unitsPerPkg: number;
                averageCost: number;
            }
        > = {};

        for (const mokaSale of itemSales) {
            // Strip variant suffix: "Americano - House Blend" → try as-is first, then base name
            const mokaName = mokaSale.name.trim();
            const qtySold = mokaSale.item_sold - mokaSale.item_refunded; // net sold
            if (qtySold <= 0) continue;

            // Try exact match, then without variant suffix
            let product = productByName.get(mokaName.toLowerCase());
            if (!product) {
                // Try stripping " - Variant" suffix (Moka format: "Latte - Arabica")
                const baseName = mokaName.split(" - ")[0].trim();
                product = productByName.get(baseName.toLowerCase());
            }

            if (!product) {
                unmappedItems.push({
                    name: mokaName,
                    quantity: qtySold,
                    category: mokaSale.category_name,
                    gross: mokaSale.gross_sales,
                });
                continue;
            }

            syncedItems.push({
                mokaName,
                bbcProduct: product.name,
                quantity: qtySold,
                category: mokaSale.category_name,
            });

            // Process recipe lines
            for (const recipe of product.recipes) {
                const inv = recipe.inventoryItem;

                // Skip SUPPLY items (cups, ice, etc.)
                if (inv.type === "SUPPLY") {
                    if (!skippedSupplies.includes(inv.name)) {
                        skippedSupplies.push(inv.name);
                    }
                    continue;
                }

                const totalRecipeQty = recipe.quantityNeeded * qtySold;

                if (!deductionMap[inv.id]) {
                    deductionMap[inv.id] = {
                        totalRecipeQty: 0,
                        name: inv.name,
                        type: inv.type,
                        purchaseUnit: inv.purchaseUnit,
                        unitsPerPkg: inv.unitsPerPkg || 1,
                        averageCost: inv.averageCost || 0,
                    };
                }
                deductionMap[inv.id].totalRecipeQty += totalRecipeQty;
            }
        }

        // 5. Find CAFE location
        const cafeLocation = await prisma.location.findFirst({
            where: { type: "CAFE" },
        });

        if (!cafeLocation) {
            return NextResponse.json(
                { error: "CAFE location not found" },
                { status: 500 }
            );
        }

        // 6. Apply deductions in a transaction
        const deductionResults: {
            item: string;
            type: string;
            recipeQty: number;
            stockDeducted: number;
            stockUnit: string;
            newBalance: number;
        }[] = [];

        await prisma.$transaction(async (tx) => {
            for (const [invId, data] of Object.entries(deductionMap)) {
                // Convert recipe-unit qty → purchase-unit qty (matching checkout logic)
                const stockDeductQty = data.purchaseUnit
                    ? data.totalRecipeQty / data.unitsPerPkg
                    : data.totalRecipeQty;

                const currentStock = await tx.stock.findFirst({
                    where: { locationId: cafeLocation.id, inventoryItemId: invId },
                });

                if (!currentStock) {
                    deductionResults.push({
                        item: data.name,
                        type: data.type,
                        recipeQty: Math.round(data.totalRecipeQty * 100) / 100,
                        stockDeducted: 0,
                        stockUnit: data.purchaseUnit || "unit",
                        newBalance: 0,
                    });
                    continue;
                }

                const updatedStock = await tx.stock.update({
                    where: { id: currentStock.id },
                    data: { quantity: { decrement: stockDeductQty } },
                });

                await tx.stockLedger.create({
                    data: {
                        inventoryItemId: invId,
                        locationId: cafeLocation.id,
                        transactionType: "MOKA_SALE",
                        referenceId: `moka-sync-${startDate}`,
                        quantityChange: -stockDeductQty,
                        balance: updatedStock.quantity,
                        costAtTime: data.averageCost,
                    },
                });

                deductionResults.push({
                    item: data.name,
                    type: data.type,
                    recipeQty: Math.round(data.totalRecipeQty * 100) / 100,
                    stockDeducted: Math.round(stockDeductQty * 1000) / 1000,
                    stockUnit: data.purchaseUnit || "unit",
                    newBalance: Math.round(updatedStock.quantity * 1000) / 1000,
                });
            }
        });

        return NextResponse.json({
            message: `Sync berhasil untuk ${startDate}`,
            transactionCount: mokaResponse.data.total_item_sold,
            totalGross: mokaResponse.data.total_gross_sales,
            totalNet: mokaResponse.data.total_net_sales,
            syncedItems,
            unmappedItems,
            deductions: deductionResults,
            skippedSupplies,
        });
    } catch (error: any) {
        console.error("Moka sync error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
