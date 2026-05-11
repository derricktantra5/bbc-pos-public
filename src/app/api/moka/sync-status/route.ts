import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Lightweight health check for the auto-sync flow.
 * Reads from stock_ledgers (MOKA_SALE) — no Moka API call.
 *
 * Health thresholds (hours since last MOKA_SALE entry):
 *   healthy  < 12h  (within typical opname cadence)
 *   stale    12–30h (one missed cycle but recoverable)
 *   critical > 30h  (multiple missed cycles, investigate)
 */
export async function GET() {
  try {
  const last = await prisma.stockLedger.findFirst({
    where: { transactionType: "MOKA_SALE" },
    orderBy: { date: "desc" },
    select: { date: true, referenceId: true },
  });

  const now = new Date();
  const hoursSince = last ? (now.getTime() - last.date.getTime()) / (1000 * 60 * 60) : null;
  const health =
    hoursSince === null ? "unknown" :
    hoursSince < 12 ? "healthy" :
    hoursSince < 30 ? "stale" :
    "critical";

  // 24h activity stats
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const recent = await prisma.stockLedger.findMany({
    where: { transactionType: "MOKA_SALE", date: { gte: cutoff } },
    select: { referenceId: true, quantityChange: true, costAtTime: true },
  });
  const distinctSyncRuns = new Set(recent.map(r => r.referenceId)).size;
  const itemsDeducted = recent.length;
  const cogsDeducted = recent.reduce((s, r) => s + Math.abs(r.quantityChange) * r.costAtTime, 0);

  return NextResponse.json({
    lastSyncedAt: last?.date ?? null,
    lastSyncRefId: last?.referenceId ?? null,
    hoursSinceLastSync: hoursSince === null ? null : Math.round(hoursSince * 10) / 10,
    health,
    last24h: {
      syncRuns: distinctSyncRuns,
      itemsDeducted,
      cogsDeducted: Math.round(cogsDeducted),
    },
  });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
