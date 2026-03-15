import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { items, paymentMethod, memberId, totalGross, locationId, discountAmount } = body;

        if (!items || items.length === 0 || !paymentMethod || totalGross === undefined || !locationId) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        // 1. Validate the provided location
        const cafeLocation = await prisma.location.findUnique({
            where: { id: locationId },
        });

        if (!cafeLocation || cafeLocation.type !== "CAFE") {
            return NextResponse.json({ error: "Invalid or missing Cafe location for stock deduction." }, { status: 400 });
        }

        // 2. Wrap all operations in a Prisma Transaction to ensure atomic data integrity
        const transactionResult = await prisma.$transaction(async (tx) => {
            let totalCogs = 0;
            let totalCups = 0;
            const transactionItemsData: any[] = [];

            // Pre-fetch all recipes for the products being bought to calculate COGS and Stock Deduction
            for (const item of items) {
                const product = await tx.product.findUnique({
                    where: { id: item.productId },
                    include: { category: true,
                        recipes: {
                            include: { inventoryItem: true }
                        }
                    }
                });

                if (!product) throw new Error(`Product ${item.productId} not found`);

                let currentItemVariant = null;
                if (item.variantId) {
                    currentItemVariant = await tx.productVariant.findUnique({
                        where: { id: item.variantId },
                        include: { recipes: { include: { inventoryItem: true } } }
                    });
                }

                let basePrice = currentItemVariant ? currentItemVariant.price : product.basePrice;
                if (paymentMethod === "GRABFOOD") {
                    basePrice = currentItemVariant 
                        ? (currentItemVariant.grabPrice ?? (currentItemVariant.price * 1.2))
                        : (product.grabPrice ?? (product.basePrice * 1.2));
                } else if (paymentMethod === "GOFOOD") {
                    basePrice = currentItemVariant 
                        ? (currentItemVariant.gojekPrice ?? (currentItemVariant.price * 1.2))
                        : (product.gojekPrice ?? (product.basePrice * 1.2));
                }

                let modPrice = 0;
                if (item.modifiers && item.modifiers.options) {
                    modPrice = item.modifiers.options.reduce((sum: number, opt: any) => {
                        let delta = opt.priceDelta || 0;
                        if (paymentMethod === "GRABFOOD") delta = opt.grabPriceDelta ?? (delta > 0 ? delta * 1.2 : 0);
                        if (paymentMethod === "GOFOOD") delta = opt.gojekPriceDelta ?? (delta > 0 ? delta * 1.2 : 0);
                        return sum + delta;
                    }, 0);
                }

                const priceAtSale = basePrice + modPrice;

                transactionItemsData.push({
                    productId: product.id,
                    variantId: item.variantId || null,
                    quantity: item.quantity,
                    priceAtSale,
                    modifiers: item.modifiers ? (typeof item.modifiers === 'string' ? item.modifiers : JSON.stringify(item.modifiers)) : null
                });

                // If this is a Coffee or Non-Coffee drink, it counts towards the cups
                if (product.category?.name === "Coffee" || product.category?.name === "Non-Coffee") {
                    totalCups += item.quantity;
                }

                // Calculate COGS and Queue Stock Deductions based on BOM (Bill of Materials)
                const activeRecipes = (currentItemVariant && currentItemVariant.recipes && currentItemVariant.recipes.length > 0) 
                    ? currentItemVariant.recipes 
                    : product.recipes;

                for (const recipeLine of activeRecipes) {
                    const requiredQtyPerCup = recipeLine.quantityNeeded;
                    const totalRequiredQty = requiredQtyPerCup * item.quantity;
                    const avgCost = recipeLine.inventoryItem.averageCost || 0;

                    // Add to COGS
                    totalCogs += totalRequiredQty * avgCost;

                    // Deduct physical stock from the CAFE location
                    // Note: We use updateMany as a safe way in case the specific stock row doesn't perfectly exist yet, 
                    // though ideally all items should be seeded to all locations.
                    await tx.stock.updateMany({
                        where: {
                            locationId: cafeLocation.id,
                            inventoryItemId: recipeLine.inventoryItemId,
                        },
                        data: {
                            quantity: {
                                decrement: totalRequiredQty,
                            },
                        },
                    });
                }
            }

            // 3. Create the Transaction Record WITH Items
            const createdTransaction = await tx.transaction.create({
                data: {
                    totalGross: Number(totalGross),
                    paymentMethod,
                    cogsTotal: totalCogs,
                    discountAmount: discountAmount ? Number(discountAmount) : 0,
                    memberId: memberId || null,
                    locationId: locationId,
                    items: {
                        create: transactionItemsData
                    }
                },
            });

            // 4. Update Member Cup Count (Smart Loyalty)
            if (memberId && totalCups > 0) {
                await tx.member.update({
                    where: { id: memberId },
                    data: {
                        cupCount: {
                            increment: totalCups,
                        },
                    },
                });
            }

            // 5. Generate Ledger Journal Entries
            // Fetch required COAs dynamically (in a real production app these should be cached)
            const cashCoa = await tx.chartOfAccount.findUnique({ where: { code: "CASH-01" } }) || await tx.chartOfAccount.create({ data: { code: "CASH-01", name: "Cash & Bank", ledgerGroup: "CASH" } });
            const revCoa = await tx.chartOfAccount.findUnique({ where: { code: "REV-01" } }) || await tx.chartOfAccount.create({ data: { code: "REV-01", name: "Sales Revenue", ledgerGroup: "REVENUE" } });
            const cogsCoa = await tx.chartOfAccount.findUnique({ where: { code: "COGS-01" } }) || await tx.chartOfAccount.create({ data: { code: "COGS-01", name: "Cost of Goods Sold", ledgerGroup: "COGS" } });
            const invCoa = await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } }) || await tx.chartOfAccount.create({ data: { code: "INV-01", name: "Inventory Asset", ledgerGroup: "ASSET" } });
            const discCoa = await tx.chartOfAccount.findUnique({ where: { code: "DISC-01" } }) || await tx.chartOfAccount.create({ data: { code: "DISC-01", name: "Sales Discount", ledgerGroup: "REVENUE_CONTRA" } });

            const journalLines = [];
            const grossSale = Number(totalGross);
            const discAmt = discountAmount ? Number(discountAmount) : 0;
            const revenueAmt = grossSale + discAmt;

            // Debit Cash/Bank equivalent to final amount received
            journalLines.push({ coaId: cashCoa.id, debit: grossSale, credit: 0 });
            
            if (discAmt > 0) {
                // Debit Sales Discount (Contra-Revenue)
                journalLines.push({ coaId: discCoa.id, debit: discAmt, credit: 0 });
            }

            // Credit Revenue with base gross
            journalLines.push({ coaId: revCoa.id, debit: 0, credit: revenueAmt });

            if (totalCogs > 0) {
                // Debit COGS
                journalLines.push({ coaId: cogsCoa.id, debit: totalCogs, credit: 0 });
                // Credit Inventory
                journalLines.push({ coaId: invCoa.id, debit: 0, credit: totalCogs });
            }

            await tx.journalEntry.create({
                data: {
                    referenceId: createdTransaction.id,
                    description: `POS Sale - ${createdTransaction.id.slice(-6)}`,
                    lines: {
                        create: journalLines
                    }
                }
            });

            return createdTransaction;
        });

        return NextResponse.json(transactionResult, { status: 201 });
    } catch (error: any) {
        console.error("Checkout Transaction Error:", error);
        return NextResponse.json({ error: error.message || "Checkout failed due to an internal error." }, { status: 500 });
    }
}
