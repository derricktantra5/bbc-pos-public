import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchMokaItemSales, fetchMokaDetailedTransactions } from "@/lib/mokaApi";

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

        // 2. Fetch both endpoints in parallel:
        //    - item_sales for summary display
        //    - detailed transactions for stock cutting (has modifiers)
        const [summaryResponse, detailedTransactions] = await Promise.all([
            fetchMokaItemSales(startDate, endDate),
            fetchMokaDetailedTransactions(startDate, endDate),
        ]);

        const itemSales = summaryResponse.data.item_sales;

        if (detailedTransactions.length === 0) {
            return NextResponse.json({
                message: "Tidak ada transaksi Moka ditemukan.",
                transactionCount: 0,
                totalGross: 0,
                syncedItems: [],
                unmappedItems: [],
                deductions: [],
            });
        }

        // 3. Load BBC POS products with recipes + modifier options with inventory
        const [products, modifierOptions] = await Promise.all([
            prisma.product.findMany({
                where: { deletedAt: null },
                include: {
                    recipes: {
                        include: {
                            inventoryItem: {
                                select: {
                                    id: true, name: true, type: true, unit: true,
                                    purchaseUnit: true, unitsPerPkg: true, averageCost: true,
                                },
                            },
                        },
                    },
                },
            }),
            prisma.modifierOption.findMany({
                where: { inventoryItemId: { not: null } },
                include: {
                    inventoryItem: {
                        select: {
                            id: true, name: true, type: true, unit: true,
                            purchaseUnit: true, unitsPerPkg: true, averageCost: true,
                        },
                    },
                },
            }),
        ]);

        // Moka → BBC POS name aliases (when Moka name differs from BBC POS name)
        const MOKA_ALIASES: Record<string, string> = {
            "sandman": "tiramisu latte",
            "twinings tea": "hot tea",
        };

        // Build lookups
        const productByName = new Map<string, (typeof products)[0]>();
        for (const p of products) {
            productByName.set(p.name.trim().toLowerCase(), p);
        }
        // Add aliases
        for (const [mokaName, bbcName] of Object.entries(MOKA_ALIASES)) {
            const product = productByName.get(bbcName);
            if (product) productByName.set(mokaName, product);
        }

        const modOptionByName = new Map<string, (typeof modifierOptions)[0]>();
        for (const mo of modifierOptions) {
            modOptionByName.set(mo.name.trim().toLowerCase(), mo);
        }

        // 4. Process each transaction's checkouts
        const unmappedItems: { name: string; quantity: number; category: string }[] = [];
        const syncedItems: { mokaName: string; bbcProduct: string; quantity: number; modifiers: string[] }[] = [];
        const skippedSupplies: string[] = [];
        const modifierDeductions: { modifier: string; item: string; totalQty: number }[] = [];

        // Accumulate deductions: inventoryItemId → { totalRecipeQty, item info }
        const deductionMap: Record<string, {
            totalRecipeQty: number;
            name: string;
            type: string;
            purchaseUnit: string | null;
            unitsPerPkg: number;
            averageCost: number;
        }> = {};

        const addDeduction = (invId: string, recipeQty: number, inv: {
            id: string; name: string; type: string; purchaseUnit: string | null;
            unitsPerPkg: number; averageCost: number;
        }) => {
            if (inv.type === "SUPPLY") {
                if (!skippedSupplies.includes(inv.name)) skippedSupplies.push(inv.name);
                return;
            }
            if (!deductionMap[invId]) {
                deductionMap[invId] = {
                    totalRecipeQty: 0, name: inv.name, type: inv.type,
                    purchaseUnit: inv.purchaseUnit, unitsPerPkg: inv.unitsPerPkg || 1,
                    averageCost: inv.averageCost || 0,
                };
            }
            deductionMap[invId].totalRecipeQty += recipeQty;
        };

        // Track unique items for summary
        const itemQtyMap = new Map<string, { qty: number; mods: string[] }>();

        for (const payment of detailedTransactions) {
            if (payment.is_refunded) continue; // skip fully refunded transactions

            for (const checkout of payment.checkouts || []) {
                const mokaName = checkout.item_name?.trim();
                if (!mokaName) continue;

                const netQty = checkout.quantity - (checkout.refunded_quantity || 0);
                if (netQty <= 0) continue;

                // Match product (case-insensitive)
                const product = productByName.get(mokaName.toLowerCase());

                if (!product) {
                    // Track unmapped
                    const existing = unmappedItems.find(u => u.name === mokaName);
                    if (existing) existing.quantity += netQty;
                    else unmappedItems.push({ name: mokaName, quantity: netQty, category: checkout.category_name || "" });
                    continue;
                }

                // Track synced items
                const modNames = (checkout.modifiers || []).map(m => m.modifier_option_name);
                const key = mokaName.toLowerCase();
                if (!itemQtyMap.has(key)) itemQtyMap.set(key, { qty: 0, mods: [] });
                const entry = itemQtyMap.get(key)!;
                entry.qty += netQty;
                for (const mn of modNames) {
                    if (!entry.mods.includes(mn)) entry.mods.push(mn);
                }

                // Process recipe lines
                for (const recipe of product.recipes) {
                    addDeduction(
                        recipe.inventoryItemId,
                        recipe.quantityNeeded * netQty,
                        recipe.inventoryItem
                    );
                }

                // Process modifiers with inventory
                for (const mod of checkout.modifiers || []) {
                    const optionName = mod.modifier_option_name?.trim();
                    if (!optionName) continue;

                    const bbcOption = modOptionByName.get(optionName.toLowerCase());
                    if (bbcOption?.inventoryItem) {
                        const modQty = (bbcOption.inventoryQty || 1) * netQty;
                        addDeduction(bbcOption.inventoryItem.id, modQty, bbcOption.inventoryItem);

                        const existing = modifierDeductions.find(
                            d => d.modifier === optionName && d.item === bbcOption.inventoryItem!.name
                        );
                        if (existing) existing.totalQty += modQty;
                        else modifierDeductions.push({
                            modifier: optionName,
                            item: bbcOption.inventoryItem.name,
                            totalQty: modQty,
                        });
                    }
                }
            }
        }

        // Build syncedItems from itemQtyMap
        for (const [key, data] of Array.from(itemQtyMap.entries())) {
            const product = productByName.get(key);
            syncedItems.push({
                mokaName: product?.name || key,
                bbcProduct: product?.name || key,
                quantity: data.qty,
                modifiers: data.mods,
            });
        }

        // 5. Find CAFE location
        const cafeLocation = await prisma.location.findFirst({ where: { type: "CAFE" } });
        if (!cafeLocation) {
            return NextResponse.json({ error: "CAFE location not found" }, { status: 500 });
        }

        // 6. Apply deductions
        const deductionResults: {
            item: string; type: string; recipeQty: number;
            stockDeducted: number; stockUnit: string; newBalance: number;
        }[] = [];

        await prisma.$transaction(async (tx) => {
            for (const [invId, data] of Object.entries(deductionMap)) {
                const stockDeductQty = data.purchaseUnit
                    ? data.totalRecipeQty / data.unitsPerPkg
                    : data.totalRecipeQty;

                const currentStock = await tx.stock.findFirst({
                    where: { locationId: cafeLocation.id, inventoryItemId: invId },
                });

                if (!currentStock) {
                    deductionResults.push({
                        item: data.name, type: data.type,
                        recipeQty: Math.round(data.totalRecipeQty * 100) / 100,
                        stockDeducted: 0, stockUnit: data.purchaseUnit || "unit", newBalance: 0,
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
                    item: data.name, type: data.type,
                    recipeQty: Math.round(data.totalRecipeQty * 100) / 100,
                    stockDeducted: Math.round(stockDeductQty * 1000) / 1000,
                    stockUnit: data.purchaseUnit || "unit",
                    newBalance: Math.round(updatedStock.quantity * 1000) / 1000,
                });
            }

            // 7. Create journal entries for revenue + COGS
            const totalNet = summaryResponse.data.total_net_sales;

            // Calculate total COGS from deductions (recipeQty × averageCost)
            let totalCogs = 0;
            for (const data of Object.values(deductionMap)) {
                totalCogs += data.totalRecipeQty * data.averageCost;
            }

            // Get COAs
            const cashCoa = await tx.chartOfAccount.findUnique({ where: { code: "CASH-01" } });
            const revCoa = await tx.chartOfAccount.findUnique({ where: { code: "REV-01" } });
            const cogsCoa = await tx.chartOfAccount.findUnique({ where: { code: "COGS-01" } });
            // Moka sales are cafe-side; deduct from AS-07 (Inventory Cafe). Fall back to legacy INV-01.
            const invCoa = await tx.chartOfAccount.findFirst({ where: { code: "AS-07" } })
                ?? await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } });

            if (cashCoa && revCoa && cogsCoa && invCoa && totalNet > 0) {
                const journalLines: { coaId: string; debit: number; credit: number }[] = [];

                // Dr. Cash (net sales — what actually settles to bank)
                journalLines.push({ coaId: cashCoa.id, debit: totalNet, credit: 0 });
                // Cr. Revenue (net sales)
                journalLines.push({ coaId: revCoa.id, debit: 0, credit: totalNet });
                // Dr. COGS / Cr. Inventory
                if (totalCogs > 0) {
                    journalLines.push({ coaId: cogsCoa.id, debit: totalCogs, credit: 0 });
                    journalLines.push({ coaId: invCoa.id, debit: 0, credit: totalCogs });
                }

                await tx.journalEntry.create({
                    data: {
                        referenceId: `moka-sync-${startDate}`,
                        description: `Moka POS Sales ${startDate} (${detailedTransactions.length} txns)`,
                        lines: { create: journalLines },
                    },
                });
            }
        });

        return NextResponse.json({
            message: `Sync berhasil untuk ${startDate}`,
            transactionCount: detailedTransactions.length,
            totalItemsSold: summaryResponse.data.total_item_sold,
            totalGross: summaryResponse.data.total_gross_sales,
            totalNet: summaryResponse.data.total_net_sales,
            syncedItems,
            unmappedItems,
            deductions: deductionResults,
            modifierDeductions,
            skippedSupplies,
        });
    } catch (error: any) {
        console.error("Moka sync error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
