import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "@/lib/fonnte";

/**
 * Auto-sync unsynced Moka sales before opname.
 * Finds dates from system start (Apr 1) to today that have no MOKA_SALE ledger entry,
 * then calls the Moka sync logic for each.
 */
async function autoSyncMokaBeforeOpname(): Promise<{ syncedDates: string[]; errors: string[] }> {
  const syncedDates: string[] = [];
  const errors: string[] = [];

  try {
    // Dynamic import to avoid circular deps
    const { fetchMokaItemSales, fetchMokaDetailedTransactions } = await import("@/lib/mokaApi");

    // Find all existing MOKA_SALE sync dates
    const existingSyncs = await prisma.stockLedger.findMany({
      where: { transactionType: "MOKA_SALE" },
      select: { referenceId: true },
      distinct: ["referenceId"],
    });
    const syncedSet = new Set(existingSyncs.map(s => s.referenceId));

    // Generate date range: from Apr 1 to yesterday (today's sales are still happening)
    const today = new Date();
    today.setHours(today.getHours() + 7); // UTC to WIB
    const todayStr = today.toISOString().slice(0, 10);

    // Start from first transaction or Apr 1
    const firstTxn = await prisma.journalEntry.findFirst({
      where: { description: { startsWith: "Moka POS" } },
      orderBy: { date: "asc" },
      select: { date: true },
    });
    const startDate = firstTxn ? firstTxn.date.toISOString().slice(0, 10) : "2026-04-01";

    // Build list of dates to sync (startDate to today inclusive)
    const datesToSync: string[] = [];
    const d = new Date(startDate + "T00:00:00+07:00");
    const end = new Date(todayStr + "T00:00:00+07:00");
    while (d <= end) {
      const ds = d.toISOString().slice(0, 10);
      if (!syncedSet.has(`moka-sync-${ds}`)) {
        datesToSync.push(ds);
      }
      d.setDate(d.getDate() + 1);
    }

    if (datesToSync.length === 0) return { syncedDates, errors };

    // Sync each date
    const cafeLocation = await prisma.location.findFirst({ where: { type: "CAFE" } });
    if (!cafeLocation) return { syncedDates, errors: ["CAFE location not found"] };

    const [products, modifierOptions] = await Promise.all([
      prisma.product.findMany({
        where: { deletedAt: null },
        include: { recipes: { include: { inventoryItem: { select: { id: true, name: true, type: true, unit: true, purchaseUnit: true, unitsPerPkg: true, averageCost: true } } } } },
      }),
      prisma.modifierOption.findMany({
        where: { inventoryItemId: { not: null } },
        include: { inventoryItem: { select: { id: true, name: true, type: true, unit: true, purchaseUnit: true, unitsPerPkg: true, averageCost: true } } },
      }),
    ]);

    const MOKA_ALIASES: Record<string, string> = { "sandman": "tiramisu latte", "twinings tea": "hot tea" };
    const productByName = new Map(products.map(p => [p.name.trim().toLowerCase(), p]));
    for (const [mokaName, bbcName] of Object.entries(MOKA_ALIASES)) {
      const product = productByName.get(bbcName);
      if (product) productByName.set(mokaName, product);
    }
    const modOptionByName = new Map(modifierOptions.map(mo => [mo.name.trim().toLowerCase(), mo]));

    for (const date of datesToSync) {
      try {
        const [summaryResponse, detailedTransactions] = await Promise.all([
          fetchMokaItemSales(date, date),
          fetchMokaDetailedTransactions(date, date),
        ]);

        if (detailedTransactions.length === 0) continue;

        // Build deduction map
        const deductionMap: Record<string, { totalRecipeQty: number; name: string; type: string; purchaseUnit: string | null; unitsPerPkg: number; averageCost: number }> = {};
        const addDeduction = (invId: string, recipeQty: number, inv: any) => {
          if (inv.type === "SUPPLY") return;
          if (!deductionMap[invId]) deductionMap[invId] = { totalRecipeQty: 0, name: inv.name, type: inv.type, purchaseUnit: inv.purchaseUnit, unitsPerPkg: inv.unitsPerPkg || 1, averageCost: inv.averageCost || 0 };
          deductionMap[invId].totalRecipeQty += recipeQty;
        };

        for (const payment of detailedTransactions) {
          if ((payment as any).is_refunded) continue;
          for (const checkout of (payment as any).checkouts || []) {
            const mokaName = checkout.item_name?.trim();
            if (!mokaName) continue;
            const netQty = checkout.quantity - (checkout.refunded_quantity || 0);
            if (netQty <= 0) continue;
            const product = productByName.get(mokaName.toLowerCase());
            if (!product) continue;
            for (const recipe of product.recipes) {
              addDeduction(recipe.inventoryItemId, recipe.quantityNeeded * netQty, recipe.inventoryItem);
            }
            for (const mod of checkout.modifiers || []) {
              const bbcOption = modOptionByName.get(mod.modifier_option_name?.trim()?.toLowerCase());
              if (bbcOption?.inventoryItem) {
                addDeduction(bbcOption.inventoryItem.id, ((bbcOption as any).inventoryQty || 1) * netQty, bbcOption.inventoryItem);
              }
            }
          }
        }

        // Apply deductions in transaction
        await prisma.$transaction(async (tx) => {
          for (const [invId, data] of Object.entries(deductionMap)) {
            const stockDeductQty = data.purchaseUnit ? data.totalRecipeQty / data.unitsPerPkg : data.totalRecipeQty;
            const currentStock = await tx.stock.findFirst({ where: { locationId: cafeLocation.id, inventoryItemId: invId } });
            if (!currentStock) continue;
            const updatedStock = await tx.stock.update({ where: { id: currentStock.id }, data: { quantity: { decrement: stockDeductQty } } });
            await tx.stockLedger.create({
              data: { inventoryItemId: invId, locationId: cafeLocation.id, transactionType: "MOKA_SALE", referenceId: `moka-sync-${date}`, quantityChange: -stockDeductQty, balance: updatedStock.quantity, costAtTime: data.averageCost },
            });
          }

          // Journal entry
          const totalNet = summaryResponse.data.total_net_sales;
          let totalCogs = 0;
          for (const data of Object.values(deductionMap)) totalCogs += data.totalRecipeQty * data.averageCost;
          const cashCoa = await tx.chartOfAccount.findUnique({ where: { code: "CASH-01" } });
          const revCoa = await tx.chartOfAccount.findUnique({ where: { code: "REV-01" } });
          const cogsCoa = await tx.chartOfAccount.findUnique({ where: { code: "COGS-01" } });
          const invCoa = await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } });
          if (cashCoa && revCoa && cogsCoa && invCoa && totalNet > 0) {
            const lines: { coaId: string; debit: number; credit: number }[] = [
              { coaId: cashCoa.id, debit: totalNet, credit: 0 },
              { coaId: revCoa.id, debit: 0, credit: totalNet },
            ];
            if (totalCogs > 0) {
              lines.push({ coaId: cogsCoa.id, debit: totalCogs, credit: 0 });
              lines.push({ coaId: invCoa.id, debit: 0, credit: totalCogs });
            }
            await tx.journalEntry.create({ data: { referenceId: `moka-sync-${date}`, description: `Moka POS Sales ${date} (${detailedTransactions.length} txns)`, lines: { create: lines } } });
          }
        });

        syncedDates.push(date);
      } catch (e: any) {
        errors.push(`${date}: ${e.message}`);
      }
    }
  } catch (e: any) {
    errors.push(`Auto-sync init error: ${e.message}`);
  }

  return { syncedDates, errors };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { locationId, items, silent } = body;

    if (!locationId || !items || items.length === 0) {
      return NextResponse.json({ error: "Missing location or items" }, { status: 400 });
    }

    // Auto-sync Moka sales before processing opname
    const mokaSync = await autoSyncMokaBeforeOpname();

    const { records, inventoryItemIds } = await prisma.$transaction(async (tx) => {
      const records = [];
      const inventoryItemIds: string[] = [];

      // Fetch COAs once
      const invCoa = await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } });
      let wasteCoa = await tx.chartOfAccount.findFirst({
        where: { name: "Stock Shrinkage / Waste", ledgerGroup: "OPERATIONAL" }
      });
      if (!wasteCoa) {
        wasteCoa = await tx.chartOfAccount.create({
          data: { code: "OPEX-WASTE-01", name: "Stock Shrinkage / Waste", ledgerGroup: "OPERATIONAL" }
        });
      }

      // Accumulate totals for batched expense/journal
      let totalLossCost = 0;
      let totalGainCost = 0;
      const lossLines: string[] = [];
      const gainLines: string[] = [];
      const batchRefId = `opname-${new Date().toISOString().slice(0, 10)}-${Date.now()}`;

      for (const item of items) {
        const { inventoryItemId, physicalQty } = item;
        inventoryItemIds.push(inventoryItemId);

        const stock = await tx.stock.findUnique({
          where: { locationId_inventoryItemId: { locationId, inventoryItemId } }
        });

        const systemQty = stock ? stock.quantity : 0;
        const difference = physicalQty - systemQty;

        const opname = await tx.stockOpname.create({
          data: { locationId, inventoryItemId, systemQty, physicalQty, difference }
        });

        if (stock) {
          await tx.stock.update({ where: { id: stock.id }, data: { quantity: physicalQty } });
        } else {
          await tx.stock.create({ data: { locationId, inventoryItemId, quantity: physicalQty, bufferLimit: 0 } });
        }

        if (difference !== 0) {
          const invItem = await tx.inventoryItem.findUnique({ where: { id: inventoryItemId } });
          const costAtTime = invItem?.averageCost || 0;
          const displayUnit = (invItem as any)?.purchaseUnit || invItem?.unit || "";

          await tx.stockLedger.create({
            data: {
              inventoryItemId, locationId,
              transactionType: difference < 0 ? "OPNAME_LOSS" : "OPNAME_GAIN",
              referenceId: opname.id,
              quantityChange: difference,
              balance: physicalQty,
              costAtTime,
            }
          });

          const adjustmentCost = Math.abs(difference) * costAtTime;

          if (difference < 0 && adjustmentCost > 0) {
            totalLossCost += adjustmentCost;
            lossLines.push(`${invItem?.name} (${Math.abs(Math.round(difference * 100) / 100)} ${displayUnit})`);
          }
          if (difference > 0 && adjustmentCost > 0) {
            totalGainCost += adjustmentCost;
            gainLines.push(`${invItem?.name} (+${Math.round(difference * 100) / 100} ${displayUnit})`);
          }
        }

        records.push(opname);
      }

      // Batched loss: 1 expense + 1 journal
      if (totalLossCost > 0 && invCoa && wasteCoa) {
        const dateStr = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
        await tx.expense.create({
          data: {
            date: new Date(),
            ledgerGroup: "OPERATIONAL",
            accountName: "Stock Shrinkage / Waste",
            coaId: wasteCoa.id,
            amount: totalLossCost,
            description: `Stock Opname ${dateStr} — ${lossLines.length} item loss: ${lossLines.slice(0, 5).join(", ")}${lossLines.length > 5 ? ` +${lossLines.length - 5} lainnya` : ""}`,
          }
        });
        await tx.journalEntry.create({
          data: {
            referenceId: batchRefId,
            description: `Stock Opname Loss ${dateStr} (${lossLines.length} items, Rp ${Math.round(totalLossCost).toLocaleString("id-ID")})`,
            lines: {
              create: [
                { coaId: wasteCoa.id, debit: totalLossCost, credit: 0 },
                { coaId: invCoa.id, debit: 0, credit: totalLossCost },
              ]
            }
          }
        });
      }

      // Batched gain: 1 journal
      if (totalGainCost > 0 && invCoa && wasteCoa) {
        const dateStr = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
        await tx.journalEntry.create({
          data: {
            referenceId: batchRefId,
            description: `Stock Opname Gain ${dateStr} (${gainLines.length} items, Rp ${Math.round(totalGainCost).toLocaleString("id-ID")})`,
            lines: {
              create: [
                { coaId: invCoa.id, debit: totalGainCost, credit: 0 },
                { coaId: wasteCoa.id, debit: 0, credit: totalGainCost },
              ]
            }
          }
        });
      }

      return { records, inventoryItemIds };
    });

    // Background: Send replenishment summary via WA after opname
    // Skip WA notification if silent flag is set (e.g. bot/API calls that shouldn't spam group)
    if (silent) {
      return NextResponse.json({
        success: true,
        records,
        mokaSynced: mokaSync.syncedDates,
        mokaSyncErrors: mokaSync.errors,
      }, { status: 201 });
    }
    try {
      const cafeLocation = await prisma.location.findUnique({ where: { id: locationId } });
      const warehouse = await prisma.location.findFirst({ where: { type: "WAREHOUSE" } });

      if (cafeLocation && warehouse) {
        // Fetch all cafe stocks with buffer
        const cafeStocks = await prisma.stock.findMany({
          where: { locationId },
          include: { inventoryItem: { include: { supplier: true } } },
        });
        const warehouseStocks = await prisma.stock.findMany({
          where: { locationId: warehouse.id },
        });
        const whMap = new Map(warehouseStocks.map(s => [s.inventoryItemId, s]));

        // Check pending POs
        const pendingPOItems = await prisma.purchaseOrderItem.findMany({
          where: { purchaseOrder: { status: { in: ["PENDING", "PARTIAL_RECEIVED"] }, deletedAt: null } },
          select: { inventoryItemId: true, quantityOrdered: true, quantityReceived: true },
        });
        const pendingMap = new Map<string, number>();
        for (const pi of pendingPOItems) {
          const pending = pi.quantityOrdered - pi.quantityReceived;
          if (pending > 0) pendingMap.set(pi.inventoryItemId, (pendingMap.get(pi.inventoryItemId) ?? 0) + pending);
        }

        const transferLines: string[] = [];
        const poUrgentLines: string[] = [];
        const cafeStockLines: string[] = [];

        for (const cs of cafeStocks) {
          const item = cs.inventoryItem;
          if (item.type === "SEMI_FINISHED") continue;
          const buffer = cs.bufferLimit > 0 ? cs.bufferLimit : (item.minStock ?? 0);
          if (buffer <= 0) continue;
          if (cs.quantity >= buffer) continue;

          const unit = (item as any).purchaseUnit || item.unit;
          const shortage = Math.ceil(buffer - cs.quantity);
          const whQty = whMap.get(item.id)?.quantity ?? 0;
          const pendingQty = pendingMap.get(item.id) ?? 0;
          const qtyDisplay = (n: number) => Math.round(n * 100) / 100;

          cafeStockLines.push(`• ${item.name}: *${qtyDisplay(cs.quantity)}* ${unit} (buffer ${buffer})`);

          if (whQty > 0) {
            const canTransfer = Math.min(Math.floor(whQty), shortage);
            if (canTransfer > 0) {
              transferLines.push(`• ${item.name} — *${canTransfer}* ${unit} (gudang: ${qtyDisplay(whQty)})`);
            }
          }

          const needPO = Math.max(0, shortage - Math.floor(whQty) - pendingQty);
          if (needPO > 0) {
            poUrgentLines.push(`• ${item.name} — *${needPO}* ${unit}${pendingQty > 0 ? ` (PO pending: ${pendingQty})` : ""}`);
          }
        }

        if (cafeStockLines.length > 0) {
          let msg = `📋 *HASIL STOCK OPNAME — ${cafeLocation.name}*\n`;
          msg += `${new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}\n\n`;

          msg += `🔴 *STOK CAFE KURANG (${cafeStockLines.length} item):*\n`;
          msg += cafeStockLines.join("\n") + "\n";

          if (transferLines.length > 0) {
            msg += `\n📦 *KIRIM DARI GUDANG (${transferLines.length} item):*\n`;
            msg += transferLines.join("\n") + "\n";
          }

          if (poUrgentLines.length > 0) {
            msg += `\n🛒 *URGENT — BUAT PO (${poUrgentLines.length} item):*\n`;
            msg += poUrgentLines.join("\n") + "\n";
          }

          if (transferLines.length === 0 && poUrgentLines.length === 0) {
            msg += `\n✅ Semua bisa di-cover dari gudang atau PO pending.`;
          }

          sendWhatsappMessage(msg, undefined, "inventory").catch(() => {});
        }
      }
    } catch (e) {
      console.error("[Opname WA Alert]", e);
    }

    return NextResponse.json({
      success: true,
      records,
      mokaSynced: mokaSync.syncedDates,
      mokaSyncErrors: mokaSync.errors,
    }, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
