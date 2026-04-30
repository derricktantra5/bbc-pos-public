import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "@/lib/fonnte";

// Moka API config — both must be set in .env (same names as src/lib/mokaApi.ts uses).
// Fail fast at request time rather than silently falling back to a baked-in token.
const MOKA_ALIASES: Record<string, string> = { sandman: "tiramisu latte", "twinings tea": "hot tea" };

function getMokaConfig(): { outletId: string; token: string; baseUrl: string } {
  const outletId = process.env.MOKA_OUTLET_ID;
  const token = process.env.MOKA_ACCESS_TOKEN;
  const baseUrl = process.env.MOKA_API_BASE_URL || "https://api.mokapos.com";
  if (!outletId) throw new Error("MOKA_OUTLET_ID env var not set");
  if (!token) throw new Error("MOKA_ACCESS_TOKEN env var not set");
  return { outletId, token, baseUrl };
}

// Default lookback when no prior sync exists (30 days)
const DEFAULT_LOOKBACK_MS = 30 * 24 * 60 * 60 * 1000;

// Skip sync if last one was within this window (prevents stampede on rapid resubmits)
const MIN_SYNC_INTERVAL_MS = 60 * 1000;

async function fetchMokaTransactionsWindow(sinceUnix: number, untilUnix: number) {
  const { outletId, token, baseUrl } = getMokaConfig();
  const all: any[] = [];
  let page = 1;
  while (true) {
    const url = `${baseUrl}/v3/outlets/${outletId}/reports/get_latest_transactions?per_page=200&page=${page}&since=${sinceUnix}&until=${untilUnix}&reorder_type=ASC`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Moka API ${res.status}: ${body.slice(0, 300)}`);
    }
    const j: any = await res.json();
    const payments = j.data?.payments || [];
    all.push(...payments);
    if (payments.length < 200) break;
    page += 1;
    if (page > 50) throw new Error("Moka pagination runaway (>50 pages)");
  }
  return all;
}

/**
 * Timestamp-based auto-sync: pulls Moka transactions in window [last_synced_at, NOW]
 * and deducts inventory + posts journal entries. Throws on Moka API failure so the
 * caller blocks opname submission rather than recording a fake-loss snapshot.
 */
async function autoSyncMokaBeforeOpname(): Promise<{
  syncedTransactions: number;
  deductedItems: number;
  totalCogs: number;
  unmappedItems: { name: string; qty: number }[];
  windowStart: Date;
  windowEnd: Date;
  refId: string;
}> {
  const windowEnd = new Date();

  // Determine window start: latest MOKA_SALE ledger entry, or default 30d back
  const lastSync = await prisma.stockLedger.findFirst({
    where: { transactionType: "MOKA_SALE" },
    orderBy: { date: "desc" },
    select: { date: true },
  });
  const windowStart = lastSync?.date || new Date(windowEnd.getTime() - DEFAULT_LOOKBACK_MS);

  const refId = `moka-sync-${windowEnd.toISOString().slice(0, 10)}-${Math.floor(windowEnd.getTime() / 1000)}`;

  // Skip if last sync was very recent (avoids double-syncing rapid resubmits)
  if (lastSync && windowEnd.getTime() - lastSync.date.getTime() < MIN_SYNC_INTERVAL_MS) {
    return {
      syncedTransactions: 0,
      deductedItems: 0,
      totalCogs: 0,
      unmappedItems: [],
      windowStart,
      windowEnd,
      refId: `noop-recent-sync`,
    };
  }

  const cafeLocation = await prisma.location.findFirst({ where: { type: "CAFE" } });
  if (!cafeLocation) throw new Error("CAFE location not found — cannot sync Moka");

  // Fetch — let exceptions propagate so opname is blocked on Moka API failure
  const sinceUnix = Math.floor(windowStart.getTime() / 1000);
  const untilUnix = Math.floor(windowEnd.getTime() / 1000);
  const payments = await fetchMokaTransactionsWindow(sinceUnix, untilUnix);

  if (payments.length === 0) {
    // Still write a marker so windowStart advances even on quiet periods
    await prisma.stockLedger.create({
      data: {
        inventoryItemId: (await prisma.inventoryItem.findFirst({ select: { id: true } }))?.id || "marker",
        locationId: cafeLocation.id,
        transactionType: "MOKA_SALE",
        referenceId: `${refId}-empty-window`,
        quantityChange: 0,
        balance: 0,
        costAtTime: 0,
      },
    }).catch(() => {}); // best-effort marker
    return { syncedTransactions: 0, deductedItems: 0, totalCogs: 0, unmappedItems: [], windowStart, windowEnd, refId };
  }

  const [products, modifierOptions] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
      include: {
        recipes: {
          include: {
            inventoryItem: {
              select: { id: true, name: true, type: true, unit: true, purchaseUnit: true, unitsPerPkg: true, averageCost: true },
            },
          },
        },
      },
    }),
    prisma.modifierOption.findMany({
      where: { inventoryItemId: { not: null } },
      include: {
        inventoryItem: {
          select: { id: true, name: true, type: true, unit: true, purchaseUnit: true, unitsPerPkg: true, averageCost: true },
        },
      },
    }),
  ]);

  type ProductWithRecipes = (typeof products)[number];
  type ModOptionWithInv = (typeof modifierOptions)[number];
  const productByName = new Map<string, ProductWithRecipes>();
  for (const p of products) productByName.set(p.name.trim().toLowerCase(), p);
  for (const [mokaName, bbcName] of Object.entries(MOKA_ALIASES)) {
    const product = productByName.get(bbcName);
    if (product) productByName.set(mokaName, product);
  }
  const modByName = new Map<string, ModOptionWithInv>();
  for (const mo of modifierOptions) modByName.set(mo.name.trim().toLowerCase(), mo);

  const deductionMap: Record<string, { totalRecipeQty: number; name: string; purchaseUnit: string | null; unitsPerPkg: number; averageCost: number }> = {};
  const unmapped = new Map<string, number>();
  const addDeduction = (invId: string, recipeQty: number, inv: any) => {
    if (inv.type === "SUPPLY") return;
    if (!deductionMap[invId]) {
      deductionMap[invId] = {
        totalRecipeQty: 0,
        name: inv.name,
        purchaseUnit: inv.purchaseUnit,
        unitsPerPkg: inv.unitsPerPkg || 1,
        averageCost: inv.averageCost || 0,
      };
    }
    deductionMap[invId].totalRecipeQty += recipeQty;
  };

  let totalGross = 0;
  let totalNet = 0;

  for (const payment of payments) {
    if (payment.is_refunded) continue;
    totalGross += Number(payment.subtotal || 0);
    totalNet += Number(payment.subtotal || 0) - Math.abs(Number(payment.total_discount_amount || 0));

    for (const checkout of payment.checkouts || []) {
      const mokaName = checkout.item_name?.trim();
      if (!mokaName) continue;
      const netQty = (checkout.quantity || 0) - (checkout.refunded_quantity || 0);
      if (netQty <= 0) continue;

      let product = productByName.get(mokaName.toLowerCase());
      if (!product) {
        const base = mokaName.split(" - ")[0].trim().toLowerCase();
        product = productByName.get(base);
      }
      if (!product) {
        unmapped.set(mokaName, (unmapped.get(mokaName) || 0) + netQty);
        continue;
      }

      for (const recipe of product.recipes) {
        addDeduction(recipe.inventoryItemId, recipe.quantityNeeded * netQty, recipe.inventoryItem);
      }
      for (const mod of checkout.modifiers || []) {
        const opt = modByName.get(mod.modifier_option_name?.trim()?.toLowerCase());
        if (opt?.inventoryItem) {
          addDeduction(opt.inventoryItem.id, ((opt as any).inventoryQty || 1) * netQty, opt.inventoryItem);
        }
      }
    }
  }

  let totalCogs = 0;

  await prisma.$transaction(async (tx) => {
    for (const [invId, data] of Object.entries(deductionMap)) {
      const stockDeductQty = data.purchaseUnit ? data.totalRecipeQty / data.unitsPerPkg : data.totalRecipeQty;
      totalCogs += data.totalRecipeQty * data.averageCost;

      const currentStock = await tx.stock.findFirst({ where: { locationId: cafeLocation.id, inventoryItemId: invId } });
      if (!currentStock) continue;
      const updated = await tx.stock.update({
        where: { id: currentStock.id },
        data: { quantity: { decrement: stockDeductQty } },
      });
      await tx.stockLedger.create({
        data: {
          inventoryItemId: invId,
          locationId: cafeLocation.id,
          transactionType: "MOKA_SALE",
          referenceId: refId,
          quantityChange: -stockDeductQty,
          balance: updated.quantity,
          costAtTime: data.averageCost,
        },
      });
    }

    const cashCoa = await tx.chartOfAccount.findUnique({ where: { code: "CASH-01" } });
    const revCoa = await tx.chartOfAccount.findUnique({ where: { code: "REV-01" } });
    const cogsCoa = await tx.chartOfAccount.findUnique({ where: { code: "COGS-01" } });
    const invCoa = await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } });

    if (cashCoa && revCoa && cogsCoa && invCoa && totalNet > 0) {
      const lines = [
        { coaId: cashCoa.id, debit: totalNet, credit: 0 },
        { coaId: revCoa.id, debit: 0, credit: totalNet },
      ];
      if (totalCogs > 0) {
        lines.push({ coaId: cogsCoa.id, debit: totalCogs, credit: 0 });
        lines.push({ coaId: invCoa.id, debit: 0, credit: totalCogs });
      }
      await tx.journalEntry.create({
        data: {
          referenceId: refId,
          description: `Moka POS Sales window ${windowStart.toISOString()} → ${windowEnd.toISOString()} (${payments.length} txns)`,
          lines: { create: lines },
        },
      });
    }
  }, { timeout: 60000 });

  return {
    syncedTransactions: payments.length,
    deductedItems: Object.keys(deductionMap).length,
    totalCogs,
    unmappedItems: Array.from(unmapped.entries()).map(([name, qty]) => ({ name, qty })),
    windowStart,
    windowEnd,
    refId,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { locationId, items, silent } = body;

    if (!locationId || !items || items.length === 0) {
      return NextResponse.json({ error: "Missing location or items" }, { status: 400 });
    }

    // Auto-sync Moka sales before processing opname.
    // If sync fails (Moka API down, network, etc.), BLOCK opname submit — recording
    // an opname against stale stock would create fake-loss entries that pollute P&L.
    let mokaSync: Awaited<ReturnType<typeof autoSyncMokaBeforeOpname>>;
    try {
      mokaSync = await autoSyncMokaBeforeOpname();
    } catch (e: unknown) {
      const err = e as Error;
      console.error("[Opname] Moka sync failed — blocking opname submit:", err.message);
      return NextResponse.json(
        {
          error: "Tidak bisa submit opname: Moka sync gagal. Cek Moka API token / koneksi, lalu coba lagi.",
          mokaSyncError: err.message,
          hint: "Opname tidak disimpan karena stock state tidak valid tanpa sync Moka terkini. Hubungi admin kalau Moka API memang down.",
        },
        { status: 503 }
      );
    }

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
        mokaSync: {
          syncedTransactions: mokaSync.syncedTransactions,
          deductedItems: mokaSync.deductedItems,
          totalCogs: mokaSync.totalCogs,
          unmappedItems: mokaSync.unmappedItems,
          windowStart: mokaSync.windowStart,
          windowEnd: mokaSync.windowEnd,
        },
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
      mokaSync: {
        syncedTransactions: mokaSync.syncedTransactions,
        deductedItems: mokaSync.deductedItems,
        totalCogs: mokaSync.totalCogs,
        unmappedItems: mokaSync.unmappedItems,
        windowStart: mokaSync.windowStart,
        windowEnd: mokaSync.windowEnd,
      },
    }, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
