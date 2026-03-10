import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "@/lib/fonnte";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { locationId, items } = body;

    if (!locationId || !items || items.length === 0) {
      return NextResponse.json({ error: "Missing location or items" }, { status: 400 });
    }

    const { records, inventoryItemIds } = await prisma.$transaction(async (tx) => {
      const records = [];
      const inventoryItemIds: string[] = [];

      for (const item of items) {
        const { inventoryItemId, physicalQty } = item;

        inventoryItemIds.push(inventoryItemId);

        // Get current system stock
        const stock = await tx.stock.findUnique({
          where: {
            locationId_inventoryItemId: {
              locationId,
              inventoryItemId,
            }
          }
        });

        const systemQty = stock ? stock.quantity : 0;
        const difference = physicalQty - systemQty;

        // Record the opname history
        const opname = await tx.stockOpname.create({
          data: {
            locationId,
            inventoryItemId,
            systemQty,
            physicalQty,
            difference,
          }
        });

        // Update or create the stock with the PHYSICAL quantity
        if (stock) {
          await tx.stock.update({
            where: { id: stock.id },
            data: { quantity: physicalQty },
          });
        } else {
          await tx.stock.create({
            data: {
              locationId,
              inventoryItemId,
              quantity: physicalQty,
              bufferLimit: 0,
            }
          });
        }

        records.push(opname);
      }
      return { records, inventoryItemIds };
    });

    // Background process for Minimum Stock Alerts
    const affectedItems = await prisma.inventoryItem.findMany({
      where: { id: { in: inventoryItemIds } },
      include: {
        stocks: {
          where: { locationId } // Just check against the sync'ed location stock length
        }
      }
    });

    const locationInfo = await prisma.location.findUnique({ where: { id: locationId } });
    const alerts: string[] = [];

    for (const item of affectedItems) {
      if (item.minStock && item.minStock > 0) {
        const stockRecord = item.stocks[0];
        const currentQty = stockRecord ? stockRecord.quantity : 0;
        
        if (currentQty <= item.minStock) {
          alerts.push(
            `🔴 *WARNING: STOK MENIPIS*\n\n` +
            `🔹 Lokasi: *${locationInfo?.name || "-"}*\n` +
            `📦 Barang: *${item.name}*\n` +
            `⚠️ Stok Saat Ini: *${currentQty}* ${item.unit}\n` +
            `📉 Batas Minimum: *${item.minStock}* ${item.unit}\n\n` +
            `_Harap segera melakukan Stock Transfer atau PO dari Supplier._`
          );
        }
      }
    }

    if (alerts.length > 0) {
      const messagePayload = alerts.join("\n\n---\n\n");
      // Intentionally not awaiting so the API resolves faster
      sendWhatsappMessage(messagePayload);
    }

    return NextResponse.json({ success: true, records }, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
