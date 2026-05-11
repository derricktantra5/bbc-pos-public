export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET    /api/inventory/direct-receives/[id]  — detail
 * PUT    /api/inventory/direct-receives/[id]  — edit (revise lines, fixes original receipt)
 * DELETE /api/inventory/direct-receives/[id]  — reverse + soft-delete (undo stock + journal)
 *
 * Edit policy: simplest — accept new items list, revert + re-apply (transactional).
 * Delete policy: revert stock + delete journal entry + soft-delete PO.
 */

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const po = await prisma.purchaseOrder.findUnique({
            where: { id: params.id },
            include: {
                supplier: true,
                location: true,
                items: { include: { inventoryItem: true } },
                receipts: true,
            },
        });
        if (!po || po.source !== "direct_receive") {
            return NextResponse.json({ error: "Direct receive not found" }, { status: 404 });
        }
        return NextResponse.json(po);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

async function reverseDirectReceive(tx: any, poId: string) {
    const po = await tx.purchaseOrder.findUnique({
        where: { id: poId },
        include: { items: true, receipts: true },
    });
    if (!po || po.source !== "direct_receive") throw new Error("Not a direct_receive PO");
    if (po.deletedAt) throw new Error("Already deleted");

    // 1. Revert stock for each line
    for (const it of po.items) {
        const stock = await tx.stock.findFirst({
            where: { locationId: po.locationId, inventoryItemId: it.inventoryItemId },
        });
        if (stock) {
            await tx.stock.update({
                where: { id: stock.id },
                data: { quantity: { decrement: it.quantityReceived } },
            });
        }
    }

    // 2. Delete stock_ledger entries for the receipts
    const receiptIds = po.receipts.map((r: any) => r.id);
    if (receiptIds.length > 0) {
        await tx.stockLedger.deleteMany({ where: { referenceId: { in: receiptIds } } });
    }

    // 3. Delete journal entries (referenceId = receipt id)
    if (receiptIds.length > 0) {
        const journals = await tx.journalEntry.findMany({ where: { referenceId: { in: receiptIds } } });
        for (const j of journals) {
            await tx.journalLine.deleteMany({ where: { journalEntryId: j.id } });
            await tx.journalEntry.delete({ where: { id: j.id } });
        }
    }

    // 4. Delete receipt items + receipts
    await tx.pOReceiptItem.deleteMany({ where: { receiptId: { in: receiptIds } } });
    await tx.pOReceipt.deleteMany({ where: { id: { in: receiptIds } } });

    // 5. Delete PO items + soft-delete PO
    await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: poId } });
    await tx.purchaseOrder.update({ where: { id: poId }, data: { deletedAt: new Date() } });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
    try {
        await prisma.$transaction(async (tx) => {
            await reverseDirectReceive(tx, params.id);
        });
        return NextResponse.json({ success: true, deleted: params.id });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

/**
 * PUT body:
 *   { supplierId?, locationId?, invoiceNumber?, notes?, items: [{inventoryItemId, quantity, unitPrice}] }
 *
 * Strategy: reverse old direct-receive then apply new one with same PO id.
 * For simplicity, current implementation: reverse old + create NEW direct-receive (different id).
 * Returns new PO id.
 */
export async function PUT(req: Request, { params }: { params: { id: string } }) {
    try {
        const body = await req.json();
        const { locationId, supplierId, invoiceNumber, notes, items } = body;

        if (!locationId) return NextResponse.json({ error: "locationId required" }, { status: 400 });
        if (!Array.isArray(items) || items.length === 0) {
            return NextResponse.json({ error: "items required" }, { status: 400 });
        }

        // Validate single supplier
        if (supplierId) {
            const itemsCheck = await prisma.inventoryItem.findMany({
                where: { id: { in: items.map((i: any) => i.inventoryItemId) } },
                select: { id: true, name: true, supplierId: true },
            });
            const mismatch = itemsCheck.find(i => i.supplierId !== supplierId);
            if (mismatch) {
                return NextResponse.json({
                    error: `Item "${mismatch.name}" bukan dari supplier ini`,
                }, { status: 400 });
            }
        }

        const totalAmount = items.reduce((s: number, it: any) => s + (it.quantity * it.unitPrice), 0);

        let newPoId = "";

        await prisma.$transaction(async (tx) => {
            // Step 1: reverse old PO
            await reverseDirectReceive(tx, params.id);

            // Step 2: create new direct-receive (replicating logic from /direct-receive POST inline for tx safety)
            const po = await tx.purchaseOrder.create({
                data: {
                    locationId,
                    supplierId: supplierId || undefined,
                    date: new Date(),
                    status: "COMPLETED",
                    totalAmount,
                    isPrepaid: true,
                    source: "direct_receive",
                },
            });
            newPoId = po.id;

            const receipt = await tx.pOReceipt.create({
                data: {
                    purchaseOrderId: po.id,
                    amountBilled: totalAmount,
                    paymentStatus: "PAID",
                    invoiceNumber: invoiceNumber ?? null,
                },
            });

            for (const it of items) {
                const poItem = await tx.purchaseOrderItem.create({
                    data: {
                        purchaseOrderId: po.id,
                        inventoryItemId: it.inventoryItemId,
                        quantityOrdered: it.quantity,
                        quantityReceived: it.quantity,
                        unitPrice: it.unitPrice,
                        subtotal: it.quantity * it.unitPrice,
                    },
                });
                await tx.pOReceiptItem.create({
                    data: { receiptId: receipt.id, poItemId: poItem.id, quantityReceived: it.quantity },
                });

                const stocks = await tx.stock.findMany({ where: { inventoryItemId: it.inventoryItemId } });
                const currentStockTotal = stocks.reduce((acc: number, s: any) => acc + s.quantity, 0);
                const itemData = await tx.inventoryItem.findUnique({ where: { id: it.inventoryItemId } });
                if (!itemData) continue;

                const currentAvgCost = itemData.averageCost || 0;
                const unitsPerPkg = itemData.unitsPerPkg || 1;
                const newTotalStock = currentStockTotal + it.quantity;
                let newAvgCost = currentAvgCost;
                if (newTotalStock > 0) {
                    newAvgCost = ((currentStockTotal * unitsPerPkg * currentAvgCost) + (it.quantity * it.unitPrice)) / (newTotalStock * unitsPerPkg);
                }
                await tx.inventoryItem.update({ where: { id: it.inventoryItemId }, data: { averageCost: newAvgCost } });

                const existingStock = await tx.stock.findFirst({
                    where: { locationId, inventoryItemId: it.inventoryItemId },
                });
                if (existingStock) {
                    await tx.stock.update({ where: { id: existingStock.id }, data: { quantity: { increment: it.quantity } } });
                } else {
                    await tx.stock.create({ data: { locationId, inventoryItemId: it.inventoryItemId, quantity: it.quantity } });
                }

                const stockBalance = (existingStock?.quantity || 0) + it.quantity;
                await tx.stockLedger.create({
                    data: {
                        inventoryItemId: it.inventoryItemId,
                        locationId,
                        transactionType: "DIRECT_RECEIVE",
                        referenceId: receipt.id,
                        quantityChange: it.quantity,
                        balance: stockBalance,
                        costAtTime: it.unitPrice,
                    },
                });
            }

            // Journal: location-aware inventory account
            const loc = await tx.location.findUnique({ where: { id: locationId } });
            const invCoaCode = loc?.type === "CAFE" ? "AS-07" : loc?.type === "WAREHOUSE" ? "AS-08" : "INV-01";
            const invCoa = await tx.chartOfAccount.findFirst({ where: { code: invCoaCode } })
                ?? await tx.chartOfAccount.findFirst({ where: { code: "INV-01" } });
            const cashCoa = await tx.chartOfAccount.findFirst({ where: { code: "CASH-01" } });

            if (invCoa && cashCoa && totalAmount > 0) {
                await tx.journalEntry.create({
                    data: {
                        date: new Date(),
                        referenceId: receipt.id,
                        description: `Direct Receive (revised) — ${items.length} item(s)`,
                        lines: {
                            create: [
                                { coaId: invCoa.id, debit: totalAmount, credit: 0 },
                                { coaId: cashCoa.id, debit: 0, credit: totalAmount },
                            ],
                        },
                    },
                });
            }
        });

        return NextResponse.json({ success: true, newPoId, replaced: params.id });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
