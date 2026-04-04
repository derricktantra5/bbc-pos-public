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
          const invItem = await tx.inventoryItem.findUnique({ where: { id: inventoryItemId } });
          const costAtTime = invItem?.averageCost || 0;

          await tx.stockLedger.create({
            data: {
              inventoryItemId,
              locationId,
              transactionType: difference < 0 ? "OPNAME_LOSS" : "OPNAME_GAIN",
              referenceId: opname.id,
              quantityChange: difference,
              balance: physicalQty,
              costAtTime,
            }
          });

          const adjustmentCost = Math.abs(difference) * costAtTime;

          // For shortages: create Waste Expense + Journal Entry
          if (difference < 0 && invCoa && wasteCoa && adjustmentCost > 0) {
              // Expense record
              await tx.expense.create({
                data: {
                  date: new Date(),
                  ledgerGroup: "OPERATIONAL",
                  accountName: "Stock Shrinkage / Waste",
                  coaId: wasteCoa.id,
                  amount: adjustmentCost,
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
                      { coaId: wasteCoa.id, debit: adjustmentCost, credit: 0 },
                      { coaId: invCoa.id, debit: 0, credit: adjustmentCost }
                    ]
                  }
                }
              });
          }

          // For gains: create Journal Entry (Debit Inventory / Credit Adjustment Income)
          if (difference > 0 && invCoa && adjustmentCost > 0) {
              await tx.journalEntry.create({
                data: {
                  referenceId: opname.id,
                  description: `Opname Gain - ${invItem?.name || inventoryItemId}`,
                  lines: {
                    create: [
                      { coaId: invCoa.id, debit: adjustmentCost, credit: 0 },
                      { coaId: wasteCoa?.id || invCoa.id, debit: 0, credit: adjustmentCost }
                    ]
                  }
                }
              });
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
    const lowStockLines: string[] = [];

    for (const item of affectedItems) {
      const stockRecord = item.stocks[0];
      const currentQty = stockRecord ? stockRecord.quantity : 0;
      // Prefer per-location bufferLimit; fall back to global minStock
      const threshold = stockRecord && (stockRecord as any).bufferLimit > 0
        ? (stockRecord as any).bufferLimit
        : item.minStock;
      const displayUnit = (item as any).purchaseUnit ?? item.unit;

      if (threshold > 0 && currentQty < threshold) {
        lowStockLines.push(
          `• *${item.name}* — sisa *${currentQty}* ${displayUnit} (min *${threshold}* ${displayUnit})`
        );
      }
    }

    if (lowStockLines.length > 0) {
      const message =
        `🔴 *STOK MENIPIS — ${locationInfo?.name || locationId}*\n\n` +
        `${lowStockLines.join("\n")}\n\n` +
        `_Segera lakukan Stock Transfer atau buat PO._`;
      sendWhatsappMessage(message);
    }

    return NextResponse.json({ success: true, records }, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
