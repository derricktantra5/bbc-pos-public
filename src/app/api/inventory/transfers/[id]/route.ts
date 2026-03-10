import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkAndAlertLowStock } from "@/lib/stockAlert";

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const body = await request.json();
    const { status } = body;

    if (status !== "RECEIVED") {
      return NextResponse.json({ error: "Only RECEIVED status is supported for now" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findUnique({
        where: { id },
        include: { items: true }
      });

      if (!transfer) throw new Error("Transfer not found");
      if (transfer.status === "RECEIVED") throw new Error("Transfer is already received.");

      // For each item, deduct from source, add to destination
      for (const item of transfer.items) {
        // 1. Deduct from fromLocation
        const fromStock = await tx.stock.findUnique({
          where: {
            locationId_inventoryItemId: {
              locationId: transfer.fromLocationId,
              inventoryItemId: item.inventoryItemId,
            }
          }
        });

        if (!fromStock || fromStock.quantity < item.quantity) {
          throw new Error(`Not enough stock in source location for item ID: ${item.inventoryItemId}`);
        }

        await tx.stock.update({
          where: { id: fromStock.id },
          data: { quantity: fromStock.quantity - item.quantity },
        });

        // 2. Add to toLocation
        const toStock = await tx.stock.findUnique({
          where: {
            locationId_inventoryItemId: {
              locationId: transfer.toLocationId,
              inventoryItemId: item.inventoryItemId,
            }
          }
        });

        if (toStock) {
          await tx.stock.update({
            where: { id: toStock.id },
            data: { quantity: toStock.quantity + item.quantity },
          });
        } else {
          await tx.stock.create({
            data: {
              locationId: transfer.toLocationId,
              inventoryItemId: item.inventoryItemId,
              quantity: item.quantity,
              bufferLimit: 0,
            }
          });
        }
      }

      // 3. Mark as Received
      const updatedTransfer = await tx.stockTransfer.update({
        where: { id },
        data: { status: "RECEIVED" },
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
