export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "@/lib/fonnte";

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
    const { fromLocationId, toLocationId, items, date, autoReceive } = body;

    if (!fromLocationId || !toLocationId || !items || items.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Optional backdate. Falls back to NOW. Used when a transfer was physically
    // done earlier but forgot to be input (otherwise next opname misreads it as
    // shrinkage/gain).
    const transferAt: Date | undefined = date ? new Date(date) : undefined;
    if (date && isNaN(transferAt!.getTime())) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    // Pre-check: fetch all inventory items + current warehouse stock
    const inventoryItemIds = items.map((i: any) => i.inventoryItemId);
    const [invItems, sourceStocks] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: { id: { in: inventoryItemIds } },
        include: { supplier: true },
      }),
      prisma.stock.findMany({
        where: { locationId: fromLocationId, inventoryItemId: { in: inventoryItemIds } },
      }),
    ]);

    const invMap = Object.fromEntries(invItems.map(i => [i.id, i]));
    const stockMap = Object.fromEntries(sourceStocks.map(s => [s.inventoryItemId, s]));

    // Determine actual transfer qty (capped at available) and shortfalls
    type Shortfall = { name: string; unit: string; requested: number; available: number; shortage: number; supplierId: string | null; unitPrice: number; invId: string; };
    const shortfalls: Shortfall[] = [];
    const transferItems: { inventoryItemId: string; quantity: number }[] = [];

    for (const item of items) {
      const invItem = invMap[item.inventoryItemId];
      const stock = stockMap[item.inventoryItemId];
      const available = stock?.quantity ?? 0;
      const requested = Number(item.quantity);
      const actual = Math.min(requested, available);

      if (actual > 0) {
        transferItems.push({ inventoryItemId: item.inventoryItemId, quantity: actual });
      }

      if (actual < requested) {
        shortfalls.push({
          name: invItem?.name ?? item.inventoryItemId,
          unit: invItem?.unit ?? "",
          requested,
          available,
          shortage: requested - actual,
          supplierId: invItem?.supplierId ?? null,
          unitPrice: (invItem?.averageCost ?? 0) * (invItem?.unitsPerPkg ?? 1),
          invId: item.inventoryItemId,
        });
      }
    }

    // Create transfer (only items with actual qty > 0)
    let transfer = null;
    if (transferItems.length > 0) {
      transfer = await prisma.$transaction(async (tx) => {
        const newTransfer = await tx.stockTransfer.create({
          data: {
            fromLocationId,
            toLocationId,
            status: autoReceive ? "RECEIVED" : "IN_TRANSIT",
            ...(transferAt ? { createdAt: transferAt, updatedAt: transferAt } : {}),
            items: {
              create: transferItems.map(i => ({
                inventoryItemId: i.inventoryItemId,
                quantity: i.quantity,
              })),
            },
          },
          include: { items: { include: { inventoryItem: true } } }
        });

        for (const item of newTransfer.items) {
          const sourceStock = await tx.stock.findUnique({
            where: { locationId_inventoryItemId: { locationId: fromLocationId, inventoryItemId: item.inventoryItemId } }
          });

          const updatedSource = await tx.stock.update({
            where: { id: sourceStock!.id },
            data: { quantity: { decrement: item.quantity } }
          });

          await tx.stockLedger.create({
            data: {
              inventoryItemId: item.inventoryItemId,
              locationId: fromLocationId,
              transactionType: "TRANSFER_OUT",
              referenceId: newTransfer.id,
              quantityChange: -item.quantity,
              balance: updatedSource.quantity,
              costAtTime: item.inventoryItem.averageCost || 0,
              ...(transferAt ? { date: transferAt } : {}),
            }
          });

          // When autoReceive: also bump destination stock + emit TRANSFER_IN ledger
          // in the same transaction so the transfer lands as RECEIVED with no
          // intermediate IN_TRANSIT step. Used by /mobile/direct-receive "Dari
          // Gudang" mode where the goods are already at the destination.
          if (autoReceive) {
            const destStock = await tx.stock.findUnique({
              where: { locationId_inventoryItemId: { locationId: toLocationId, inventoryItemId: item.inventoryItemId } }
            });
            let destQty: number;
            if (destStock) {
              const updatedDest = await tx.stock.update({
                where: { id: destStock.id },
                data: { quantity: { increment: item.quantity } }
              });
              destQty = updatedDest.quantity;
            } else {
              const created = await tx.stock.create({
                data: { locationId: toLocationId, inventoryItemId: item.inventoryItemId, quantity: item.quantity, bufferLimit: 0 }
              });
              destQty = created.quantity;
            }
            await tx.stockLedger.create({
              data: {
                inventoryItemId: item.inventoryItemId,
                locationId: toLocationId,
                transactionType: "TRANSFER_IN",
                referenceId: newTransfer.id,
                quantityChange: item.quantity,
                balance: destQty,
                costAtTime: item.inventoryItem.averageCost || 0,
                ...(transferAt ? { date: transferAt } : {}),
              }
            });
          }
        }

        return newTransfer;
      });
    }

    // Notify shortfalls via WA (POs created separately via replenishment page)
    if (shortfalls.length > 0) {
      const fromLoc = await prisma.location.findUnique({ where: { id: fromLocationId } });
      const toLoc = await prisma.location.findUnique({ where: { id: toLocationId } });

      const shortfallLines = shortfalls
        .map((s, i) => `${i + 1}. *${s.name}* — kurang *${s.shortage} ${s.unit}*`)
        .join("\n");

      const message =
        `⚠️ *STOK GUDANG KURANG*\n` +
        `📍 *${fromLoc?.name ?? fromLocationId} → ${toLoc?.name ?? toLocationId}*\n\n` +
        `*Kekurangan (${shortfalls.length} item):*\n${shortfallLines}\n\n` +
        `_Buat PO di halaman Replenishment._`;

      sendWhatsappMessage(message, undefined, "inventory");
    }

    return NextResponse.json({
      transfer,
      shortfalls: shortfalls.map(s => ({ name: s.name, requested: s.requested, available: s.available, shortage: s.shortage })),
    }, { status: 201 });

  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
