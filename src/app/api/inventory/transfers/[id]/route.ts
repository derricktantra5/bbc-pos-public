export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkAndAlertLowStock } from "@/lib/stockAlert";

// PUT /api/inventory/transfers/[id] — Receive (finalize) a transfer
// NOTE: Source stock is already deducted when the transfer is created (POST /api/inventory/transfers).
// This endpoint ONLY increments the destination stock and marks the transfer RECEIVED.
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;

    // Optional backdate (transfer received earlier but forgot to mark received).
    const body = await request.json().catch(() => ({}));
    const receivedAt: Date | undefined = body?.date ? new Date(body.date) : undefined;
    if (body?.date && isNaN(receivedAt!.getTime())) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findUnique({
        where: { id },
        include: {
          items: {
            include: { inventoryItem: true }
          }
        }
      });

      if (!transfer) throw new Error("Transfer not found");
      if (transfer.status === "RECEIVED") throw new Error("Transfer is already received.");
      if (transfer.status === "PENDING") throw new Error("Transfer has not been dispatched yet.");

      // For each item, increment the destination stock only (source already deducted on create)
      for (const item of transfer.items) {
        const toStock = await tx.stock.findUnique({
          where: {
            locationId_inventoryItemId: {
              locationId: transfer.toLocationId,
              inventoryItemId: item.inventoryItemId,
            }
          }
        });

        let newQty: number;
        if (toStock) {
          const updated = await tx.stock.update({
            where: { id: toStock.id },
            data: { quantity: { increment: item.quantity } },
          });
          newQty = updated.quantity;
        } else {
          const created = await tx.stock.create({
            data: {
              locationId: transfer.toLocationId,
              inventoryItemId: item.inventoryItemId,
              quantity: item.quantity,
              bufferLimit: 0,
            }
          });
          newQty = created.quantity;
        }

        // Write TRANSFER_IN StockLedger entry at destination
        await tx.stockLedger.create({
          data: {
            inventoryItemId: item.inventoryItemId,
            locationId: transfer.toLocationId,
            transactionType: "TRANSFER_IN",
            referenceId: transfer.id,
            quantityChange: item.quantity,
            balance: newQty,
            costAtTime: item.inventoryItem.averageCost || 0,
            ...(receivedAt ? { date: receivedAt } : {}),
          }
        });
      }

      // Mark as Received
      const updatedTransfer = await tx.stockTransfer.update({
        where: { id },
        data: {
          status: "RECEIVED",
          ...(receivedAt ? { updatedAt: receivedAt } : {}),
        },
      });

      return { updatedTransfer, items: transfer.items };
    });

    // Fire low stock check (asynchronous, fire-and-forget)
    checkAndAlertLowStock(result.items.map((i: any) => i.inventoryItemId));

    return NextResponse.json(result.updatedTransfer);
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// GET /api/inventory/transfers/[id] — Fetch a single transfer
export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const transfer = await prisma.stockTransfer.findUnique({
      where: { id: params.id },
      include: {
        fromLocation: true,
        toLocation: true,
        items: { include: { inventoryItem: true } }
      }
    });

    if (!transfer) {
      return NextResponse.json({ error: "Transfer not found" }, { status: 404 });
    }

    return NextResponse.json(transfer);
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
