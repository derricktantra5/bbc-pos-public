import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/inventory/transfers/[id]/undo — Undo a received transfer
// Reverts destination stock, deletes TRANSFER_IN ledger, sets status back to IN_TRANSIT
export async function POST(_req: Request, { params }: { params: { id: string } }) {
    try {
        const transfer = await prisma.stockTransfer.findUnique({
            where: { id: params.id },
            include: { items: true },
        });

        if (!transfer) return NextResponse.json({ error: "Transfer not found" }, { status: 404 });
        if (transfer.status !== "RECEIVED") return NextResponse.json({ error: "Transfer is not in RECEIVED state" }, { status: 400 });

        await prisma.$transaction(async (tx) => {
            // Revert destination stock
            for (const item of transfer.items) {
                await tx.stock.updateMany({
                    where: { locationId: transfer.toLocationId, inventoryItemId: item.inventoryItemId },
                    data: { quantity: { decrement: item.quantity } },
                });
            }

            // Delete TRANSFER_IN ledger entries
            await tx.stockLedger.deleteMany({
                where: { referenceId: transfer.id, transactionType: "TRANSFER_IN" },
            });

            // Set back to IN_TRANSIT
            await tx.stockTransfer.update({
                where: { id: params.id },
                data: { status: "IN_TRANSIT" },
            });
        });

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Undo transfer error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
