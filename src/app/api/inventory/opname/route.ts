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
  // Moka /reports/get_latest_transactions doesn't paginate by `page` — it ignores
  // the page param and returns the same first 200 every time. Cursor advance via
  // `since`. Use the last fetched payment's created_at + 1s as the next cursor.
  // Dedupe by id (since=created_at boundary may include the cursor row).
  const seenIds = new Set<string>();
  let cursor = sinceUnix;
  let iterations = 0;
  while (true) {
    if (cursor >= untilUnix) break;
    const url = `${baseUrl}/v3/outlets/${outletId}/reports/get_latest_transactions?per_page=200&since=${cursor}&until=${untilUnix}&reorder_type=ASC`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Moka API ${res.status}: ${body.slice(0, 300)}`);
    }
    const j: any = await res.json();
    const payments: any[] = j.data?.payments || [];
    let added = 0;
    for (const p of payments) {
      if (!p?.id || seenIds.has(p.id)) continue;
      seenIds.add(p.id);
      all.push(p);
      added++;
    }
    // Empty page or no progress = end of window
    if (payments.length === 0 || added === 0) break;
    // Advance cursor to the latest transaction's created_at (in unix), +1s to skip it
    const lastCreated = payments[payments.length - 1]?.created_at;
    if (!lastCreated) break;
    const nextCursor = Math.floor(new Date(lastCreated).getTime() / 1000) + 1;
    if (nextCursor <= cursor) break; // safety: cursor must move forward
    cursor = nextCursor;
    iterations++;
    if (iterations > 100) throw new Error("Moka cursor pagination >100 iterations");
  }
  return all;
}

/**
 * Timestamp-based auto-sync: pulls Moka transactions in window [last_synced_at, asOf]
 * and deducts inventory + posts journal entries. Throws on Moka API failure so the
 * caller blocks opname submission rather than recording a fake-loss snapshot.
 *
 * `asOf` defaults to NOW. Pass an earlier timestamp when reconciling a count taken
 * at time T but submitted later (e.g. count at 22:41 WIB, submit retried hours later
 * after 504). Using the count time keeps post-count sales out of the loss/gain
 * calculation; tomorrow's sync (windowStart = today's stockLedger.date = asOf) will
 * pick up the missing tail.
 */
async function autoSyncMokaBeforeOpname(asOf?: Date): Promise<{
  syncedTransactions: number;
  deductedItems: number;
  totalCogs: number;
  unmappedItems: { name: string; qty: number }[];
  windowStart: Date;
  windowEnd: Date;
  refId: string;
}> {
  const windowEnd = asOf || new Date();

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
    // Still write a marker so windowStart advances even on quiet periods.
    // date = windowEnd so tomorrow's auto-sync starts from the correct cursor.
    await prisma.stockLedger.create({
      data: {
        inventoryItemId: (await prisma.inventoryItem.findFirst({ select: { id: true } }))?.id || "marker",
        locationId: cafeLocation.id,
        transactionType: "MOKA_SALE",
        referenceId: `${refId}-empty-window`,
        quantityChange: 0,
        balance: 0,
        costAtTime: 0,
        date: windowEnd,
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
          date: windowEnd,
        },
      });
    }

    const cashCoa = await tx.chartOfAccount.findUnique({ where: { code: "CASH-01" } });
    const revCoa = await tx.chartOfAccount.findUnique({ where: { code: "REV-01" } });
    const cogsCoa = await tx.chartOfAccount.findUnique({ where: { code: "COGS-01" } });
    // Moka sync deducts from cafe inventory (AS-07). Fall back to legacy INV-01 if unset.
    const invCoa = await tx.chartOfAccount.findFirst({ where: { code: "AS-07" } })
      ?? await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } });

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
          date: windowEnd,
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
  let submissionIdForCatch: string | undefined;
  try {
    const body = await request.json();
    const { locationId, items, silent, submissionId, opnameDate } = body;
    submissionIdForCatch = submissionId;

    if (!locationId || !items || items.length === 0) {
      return NextResponse.json({ error: "Missing location or items" }, { status: 400 });
    }

    // Optional: physical-count time. When provided, Moka sync windowEnd matches the
    // count moment (so post-count sales don't bleed into loss/gain) and StockOpname
    // rows are stamped with that time. Defaults to NOW when absent.
    const opnameAt: Date = opnameDate ? new Date(opnameDate) : new Date();
    if (isNaN(opnameAt.getTime())) {
      return NextResponse.json({ error: "Invalid opnameDate" }, { status: 400 });
    }

    // Idempotency gate: dedupe retries from 504/network errors.
    // FE generates submissionId once per page mount; same id on every retry.
    if (submissionId) {
      const existing = await prisma.opnameSubmission.findUnique({
        where: { id: submissionId },
      });
      if (existing) {
        if (existing.status === "done") {
          return NextResponse.json(
            { ...(existing.responsePayload as object), idempotent: true, status: "done" },
            { status: 201 }
          );
        }
        if (existing.status === "pending") {
          return NextResponse.json(
            { error: "Submission masih diproses, tunggu beberapa detik dan cek History.", submissionId, status: "pending" },
            { status: 409 }
          );
        }
        // status === "failed" → allow retry by overwriting
        await prisma.opnameSubmission.update({
          where: { id: submissionId },
          data: { status: "pending", errorMessage: null, responsePayload: undefined },
        });
      } else {
        await prisma.opnameSubmission.create({
          data: { id: submissionId, locationId, status: "pending" },
        });
      }
    }

    // Auto-sync Moka sales before processing opname.
    // Resilience policy (revised): allow opname even if Moka sync fails. Why:
    // - Hard block makes barista unable to close shift if Moka API down → bad UX
    // - Stale Moka means some recent sales not deducted yet, but opname physical count
    //   directly OVERWRITES system qty → so the "loss" gets absorbed into next-cycle
    //   gain when Moka catches up (just shifts the timing of recognition)
    // - User can force=true to skip sync entirely (override flag)
    let mokaSync: Awaited<ReturnType<typeof autoSyncMokaBeforeOpname>> | null = null;
    let mokaSyncWarning: string | null = null;
    const force = !!body.force;

    if (!force) {
      try {
        mokaSync = await autoSyncMokaBeforeOpname(opnameAt);
      } catch (e: unknown) {
        const err = e as Error;
        console.error("[Opname] Moka sync failed — proceeding with WARNING:", err.message);
        mokaSyncWarning = `Moka sync gagal: ${err.message}. Opname tetap disimpan, tapi sales Moka terbaru belum ke-deduct dari stock. Coba sync manual setelah Moka API recovered.`;
        mokaSync = {
          syncedTransactions: 0,
          deductedItems: 0,
          totalCogs: 0,
          unmappedItems: [],
          windowStart: new Date(),
          windowEnd: new Date(),
          refId: "moka-sync-failed",
        };
      }
    } else {
      mokaSync = {
        syncedTransactions: 0,
        deductedItems: 0,
        totalCogs: 0,
        unmappedItems: [],
        windowStart: new Date(),
        windowEnd: new Date(),
        refId: "moka-sync-skipped-force",
      };
      mokaSyncWarning = "Moka sync di-skip (force=true). Sales Moka tidak ke-sync — manual sync diperlukan.";
    }

    const { records, inventoryItemIds } = await prisma.$transaction(async (tx) => {
      const records = [];
      const inventoryItemIds: string[] = [];

      // Resolve inventory COA based on opname location: AS-07 cafe / AS-08 gudang. Fall back to legacy INV-01.
      const opnameLocation = await tx.location.findUnique({ where: { id: locationId } });
      const invCoaCode = opnameLocation?.type === "CAFE" ? "AS-07"
        : opnameLocation?.type === "WAREHOUSE" ? "AS-08"
        : "INV-01";
      const invCoa = await tx.chartOfAccount.findFirst({ where: { code: invCoaCode } })
        ?? await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } });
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
      const batchRefId = `opname-${opnameAt.toISOString().slice(0, 10)}-${opnameAt.getTime()}`;

      for (const item of items) {
        const { inventoryItemId, physicalQty } = item;
        inventoryItemIds.push(inventoryItemId);

        const stock = await tx.stock.findUnique({
          where: { locationId_inventoryItemId: { locationId, inventoryItemId } }
        });

        const systemQty = stock ? stock.quantity : 0;
        const difference = physicalQty - systemQty;

        const opname = await tx.stockOpname.create({
          data: { locationId, inventoryItemId, systemQty, physicalQty, difference, date: opnameAt }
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
              date: opnameAt,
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
        const dateStr = opnameAt.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
        await tx.expense.create({
          data: {
            date: opnameAt,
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
            date: opnameAt,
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
        const dateStr = opnameAt.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
        await tx.journalEntry.create({
          data: {
            referenceId: batchRefId,
            description: `Stock Opname Gain ${dateStr} (${gainLines.length} items, Rp ${Math.round(totalGainCost).toLocaleString("id-ID")})`,
            date: opnameAt,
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
      const payload = {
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
        mokaSyncWarning,
      };
      if (submissionId) {
        await prisma.opnameSubmission.update({
          where: { id: submissionId },
          data: { status: "done", responsePayload: payload as object },
        }).catch(() => {});
      }
      return NextResponse.json(payload, { status: 201 });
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

        if (transferLines.length > 0 || poUrgentLines.length > 0) {
          let msg = `📋 *HASIL STOCK OPNAME — ${cafeLocation.name}*\n`;
          msg += `${new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}\n\n`;

          if (transferLines.length > 0) {
            msg += `📦 *KIRIM DARI GUDANG (${transferLines.length} item):*\n`;
            msg += transferLines.join("\n") + "\n";
          }

          if (poUrgentLines.length > 0) {
            msg += `\n🛒 *URGENT — BUAT PO (${poUrgentLines.length} item):*\n`;
            msg += poUrgentLines.join("\n") + "\n";
          }

          sendWhatsappMessage(msg, undefined, "inventory").catch(() => {});
        }
      }
    } catch (e) {
      console.error("[Opname WA Alert]", e);
    }

    const payload = {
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
      mokaSyncWarning,
    };
    if (submissionId) {
      await prisma.opnameSubmission.update({
        where: { id: submissionId },
        data: { status: "done", responsePayload: payload as object },
      }).catch(() => {});
    }
    return NextResponse.json(payload, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    if (submissionIdForCatch) {
      await prisma.opnameSubmission.update({
        where: { id: submissionIdForCatch },
        data: { status: "failed", errorMessage: e.message },
      }).catch(() => {});
    }
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
