import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const transfers = await prisma.stockTransfer.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        fromLocation: true,
        toLocation: true,
        items: {
          include: {
            inventoryItem: true,
          }
        }
      }
    });
    return NextResponse.json(transfers);
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fromLocationId, toLocationId, items } = body;

    if (!fromLocationId || !toLocationId || !items || items.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const transfer = await prisma.$transaction(async (tx) => {
      // 1. Create the transfer record
      const newTransfer = await tx.stockTransfer.create({
        data: {
          fromLocationId,
          toLocationId,
          status: "IN_TRANSIT",
          items: {
            create: items.map((item: any) => ({
              inventoryItemId: item.inventoryItemId,
              quantity: item.quantity,
            })),
          },
        },
        include: {
          items: { include: { inventoryItem: true } }
        }
      });

      // 2. For each item, validate source stock and deduct immediately
      for (const item of newTransfer.items) {
        const sourceStock = await tx.stock.findUnique({
          where: {
            locationId_inventoryItemId: {
              locationId: fromLocationId,
              inventoryItemId: item.inventoryItemId,
            }
          }
        });

        if (!sourceStock || sourceStock.quantity < item.quantity) {
          throw new Error(
            `Insufficient stock for "${item.inventoryItem.name}" at source. ` +
            `Available: ${sourceStock?.quantity ?? 0}, Required: ${item.quantity}`
          );
        }

        const updatedSource = await tx.stock.update({
          where: { id: sourceStock.id },
          data: { quantity: { decrement: item.quantity } }
        });

        // 3. Write TRANSFER_OUT StockLedger entry
        await tx.stockLedger.create({
          data: {
            inventoryItemId: item.inventoryItemId,
            locationId: fromLocationId,
            transactionType: "TRANSFER_OUT",
            referenceId: newTransfer.id,
            quantityChange: -item.quantity,
            balance: updatedSource.quantity,
            costAtTime: item.inventoryItem.averageCost || 0
          }
        });
      }

      return newTransfer;
    });

    return NextResponse.json(transfer, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
