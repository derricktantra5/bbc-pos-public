import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchMokaTransactions, aggregateSoldItems } from "@/lib/mokaApi";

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

        // 2. Fetch Moka transactions
        const transactions = await fetchMokaTransactions(startDate, endDate);
        if (transactions.length === 0) {
            return NextResponse.json({
                message: "Tidak ada transaksi Moka ditemukan.",
                transactionCount: 0,
                syncedItems: [],
                unmappedItems: [],
                deductions: [],
            });
        }

        // 3. Aggregate sold items
        const soldItems = aggregateSoldItems(transactions);

        // 4. Load all BBC POS products with recipes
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

        // Build name lookup (case-insensitive)
        const productByName = new Map<string, (typeof products)[0]>();
        for (const p of products) {
            productByName.set(p.name.trim().toLowerCase(), p);
        }

        // 5. Match and calculate deductions
        const unmappedItems: { name: string; quantity: number }[] = [];
        const syncedItems: { mokaName: string; bbcProduct: string; quantity: number }[] = [];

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

        const skippedSupplies: string[] = [];

        for (const [mokaName, qtySold] of Array.from(soldItems.entries())) {
            const product = productByName.get(mokaName.trim().toLowerCase());

            if (!product) {
                unmappedItems.push({ name: mokaName, quantity: qtySold });
                continue;
            }

            syncedItems.push({
                mokaName,
                bbcProduct: product.name,
                quantity: qtySold,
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

        // 6. Find CAFE location
        const cafeLocation = await prisma.location.findFirst({
            where: { type: "CAFE" },
        });

        if (!cafeLocation) {
            return NextResponse.json(
                { error: "CAFE location not found" },
                { status: 500 }
            );
        }

        // 7. Apply deductions in a transaction
        const deductionResults: {
            item: string;
            type: string;
            recipeQty: number;
            unit: string;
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
                    // No stock record — skip but log
                    deductionResults.push({
                        item: data.name,
                        type: data.type,
                        recipeQty: data.totalRecipeQty,
                        unit: "recipe",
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
                    unit: "recipe",
                    stockDeducted: Math.round(stockDeductQty * 1000) / 1000,
                    stockUnit: data.purchaseUnit || "unit",
                    newBalance: Math.round(updatedStock.quantity * 1000) / 1000,
                });
            }
        });

        return NextResponse.json({
            message: `Sync berhasil untuk ${startDate}`,
            transactionCount: transactions.length,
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
