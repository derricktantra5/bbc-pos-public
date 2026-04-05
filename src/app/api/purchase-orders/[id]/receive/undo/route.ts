import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: { id: string } }) {
    try {
        const body = await req.json();
        const { receiptId } = body;

        if (!receiptId) return NextResponse.json({ error: "receiptId required" }, { status: 400 });

        const receipt = await prisma.pOReceipt.findUnique({
            where: { id: receiptId },
            include: { items: true, purchaseOrder: true },
        });

        if (!receipt) return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
        if (receipt.purchaseOrderId !== params.id) return NextResponse.json({ error: "Receipt does not belong to this PO" }, { status: 400 });

        await prisma.$transaction(async (tx) => {
            // 1. Revert stock and PO item quantities
            for (const ri of receipt.items) {
                const poItem = await tx.purchaseOrderItem.findUnique({ where: { id: ri.poItemId } });
                if (!poItem) continue;

                await tx.stock.updateMany({
                    where: { locationId: receipt.purchaseOrder.locationId, inventoryItemId: poItem.inventoryItemId },
                    data: { quantity: { decrement: ri.quantityReceived } },
                });

                await tx.purchaseOrderItem.update({
                    where: { id: ri.poItemId },
                    data: { quantityReceived: { decrement: ri.quantityReceived } },
                });
            }

            // 2. Delete stock ledger entries
            await tx.stockLedger.deleteMany({ where: { referenceId: receiptId } });

            // 3. Delete journal entries
            const journals = await tx.journalEntry.findMany({ where: { referenceId: receiptId } });
            for (const j of journals) {
                await tx.journalLine.deleteMany({ where: { journalEntryId: j.id } });
                await tx.journalEntry.delete({ where: { id: j.id } });
            }

            // 4. Delete AP payment
            await tx.aPPayment.deleteMany({ where: { receiptId } });

            // 5. Delete receipt items + receipt
            await tx.pOReceiptItem.deleteMany({ where: { receiptId } });
            await tx.pOReceipt.delete({ where: { id: receiptId } });

            // 6. Recalculate PO status
            const updatedItems = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: params.id } });
            const anyReceived = updatedItems.some(i => i.quantityReceived > 0);
            const allReceived = updatedItems.every(i => i.quantityReceived >= i.quantityOrdered);
            await tx.purchaseOrder.update({
                where: { id: params.id },
                data: { status: allReceived ? "COMPLETED" : anyReceived ? "PARTIAL_RECEIVED" : "PENDING" },
            });
        });

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Undo receive error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
