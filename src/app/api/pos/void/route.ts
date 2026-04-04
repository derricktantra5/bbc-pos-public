import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { transactionId, voidReason } = body;

        if (!transactionId || !voidReason) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        return await prisma.$transaction(async (tx) => {
            // 1. Fetch transaction with all items, their base product recipes AND variant-level recipes
            const transaction = await tx.transaction.findUnique({
                where: { id: transactionId },
                include: {
                    items: {
                        include: {
                            product: {
                                include: {
                                    recipes: {
                                        include: { inventoryItem: true }
                                    }
                                }
                            },
                            // Include the variant if one was selected at sale time
                            variant: {
                                include: {
                                    recipes: {
                                        include: { inventoryItem: true }
                                    }
                                }
                            }
                        }
                    }
                }
            });

            if (!transaction) {
                return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
            }

            if (transaction.status === "VOIDED") {
                return NextResponse.json({ error: "Transaction already voided" }, { status: 400 });
            }

            // 2. Mark transaction as VOIDED
            const updatedTx = await tx.transaction.update({
                where: { id: transactionId },
                data: { status: "VOIDED", voidReason }
            });

            // 3. Roll back stock for each sold item (if we have a locationId)
            if (transaction.locationId) {
                for (const item of transaction.items) {
                    // Variant recipes override base product recipes if present
                    const recipesToRestore = item.variant?.recipes?.length
                        ? item.variant.recipes
                        : item.product.recipes;

                    for (const recipe of recipesToRestore) {
                        const qtyToReturn = recipe.quantityNeeded * item.quantity;

                        const currentStock = await tx.stock.findFirst({
                            where: {
                                locationId: transaction.locationId!,
                                inventoryItemId: recipe.inventoryItemId
                            }
                        });

                        if (currentStock) {
                            const updatedStock = await tx.stock.update({
                                where: { id: currentStock.id },
                                data: { quantity: { increment: qtyToReturn } }
                            });

                            await tx.stockLedger.create({
                                data: {
                                    inventoryItemId: recipe.inventoryItemId,
                                    locationId: transaction.locationId!,
                                    transactionType: "VOID_RETURN",
                                    referenceId: transaction.id,
                                    quantityChange: qtyToReturn,
                                    balance: updatedStock.quantity,
                                    costAtTime: recipe.inventoryItem.averageCost || 0
                                }
                            });
                        }
                    }

                    // Restore modifier stock deductions
                    if (item.modifiers) {
                        try {
                            const mods = typeof item.modifiers === "string" ? JSON.parse(item.modifiers) : item.modifiers;
                            const options = mods?.options || [];
                            for (const opt of options) {
                                if (!opt.inventoryItemId) continue;
                                const modQty = (opt.inventoryQty || 1) * item.quantity;

                                const modStock = await tx.stock.findFirst({
                                    where: {
                                        locationId: transaction.locationId!,
                                        inventoryItemId: opt.inventoryItemId
                                    }
                                });

                                if (modStock) {
                                    const updatedModStock = await tx.stock.update({
                                        where: { id: modStock.id },
                                        data: { quantity: { increment: modQty } }
                                    });

                                    await tx.stockLedger.create({
                                        data: {
                                            inventoryItemId: opt.inventoryItemId,
                                            locationId: transaction.locationId!,
                                            transactionType: "VOID_RETURN",
                                            referenceId: transaction.id,
                                            quantityChange: modQty,
                                            balance: updatedModStock.quantity,
                                            costAtTime: 0
                                        }
                                    });
                                }
                            }
                        } catch { /* modifiers field not parseable — skip */ }
                    }
                }
            }

            // 4. Reverse the journal entry — find original journal linked to this transaction
            const originalJournal = await tx.journalEntry.findFirst({
                where: { referenceId: transactionId },
                include: { lines: { include: { coa: true } } }
            });

            if (originalJournal) {
                // Build a mirror-reversal (swap debit ↔ credit on every line)
                const reversalLines = originalJournal.lines.map(line => ({
                    coaId: line.coaId,
                    debit: line.credit,   // swap
                    credit: line.debit,   // swap
                }));

                await tx.journalEntry.create({
                    data: {
                        referenceId: transactionId,
                        description: `VOID REVERSAL - ${originalJournal.description}`,
                        lines: { create: reversalLines }
                    }
                });
            }

            return NextResponse.json(updatedTx);
        });

    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ error: e.message || "Internal Server Error" }, { status: 500 });
    }
}
