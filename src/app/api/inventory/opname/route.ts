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

      // Fetch INV-01 COA once for waste journal entries
      const invCoa = await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } });

      // Find or create a Waste/Shrinkage OPEX account
      let wasteCoa = await tx.chartOfAccount.findFirst({
        where: { name: "Stock Shrinkage / Waste", ledgerGroup: "OPERATIONAL" }
      });
      if (!wasteCoa) {
        wasteCoa = await tx.chartOfAccount.create({
          data: {
            code: "OPEX-WASTE-01",
            name: "Stock Shrinkage / Waste",
            ledgerGroup: "OPERATIONAL"
          }
        });
      }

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

        // Create StockLedger entry for every opname (audit trail)
        if (difference !== 0) {
          await tx.stockLedger.create({
            data: {
              inventoryItemId,
              locationId,
              transactionType: difference < 0 ? "OPNAME_LOSS" : "OPNAME_GAIN",
              referenceId: opname.id,
              quantityChange: difference,
              balance: physicalQty,
              costAtTime: 0, // will be updated below
            }
          });

          // For shortages: create Waste Expense + Journal Entry
          if (difference < 0 && invCoa && wasteCoa) {
            const invItem = await tx.inventoryItem.findUnique({ where: { id: inventoryItemId } });
            const wasteCost = Math.abs(difference) * (invItem?.averageCost || 0);

            if (wasteCost > 0) {
              // Expense record
              await tx.expense.create({
                data: {
                  date: new Date(),
                  ledgerGroup: "OPERATIONAL",
                  accountName: "Stock Shrinkage / Waste",
                  coaId: wasteCoa.id,
                  amount: wasteCost,
                  description: `Opname loss: ${invItem?.name || inventoryItemId}, qty ${Math.abs(difference)} ${invItem?.unit || ""}`
                }
              });

              // Double-entry journal: Debit Waste OPEX / Credit Inventory Asset
              await tx.journalEntry.create({
                data: {
                  referenceId: opname.id,
                  description: `Opname Loss - ${invItem?.name || inventoryItemId}`,
                  lines: {
                    create: [
                      { coaId: wasteCoa.id, debit: wasteCost, credit: 0 },
                      { coaId: invCoa.id, debit: 0, credit: wasteCost }
                    ]
                  }
                }
              });
            }
          }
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
          where: { locationId }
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
      sendWhatsappMessage(messagePayload);
    }

    return NextResponse.json({ success: true, records }, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
