export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/finance/fixed-assets/depreciation
 *
 * Books monthly straight-line depreciation for all active fixed assets:
 *   Dr OPEX-DEP-01 Depreciation Expense
 *   Cr AS-06 Accumulated Depreciation
 *
 * Idempotent via referenceId = "dep-YYYY-MM" — re-running for the same
 * month returns the existing entry without double-posting.
 *
 * Body (optional):
 *   { "month": "YYYY-MM" }   defaults to previous calendar month (Jakarta)
 *
 * Designed for monthly cron — first day of new month for prior month.
 */
export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));

        // Default: previous month in Jakarta time
        const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
        const nowJakarta = new Date(Date.now() + JAKARTA_OFFSET_MS);
        const defaultYear = nowJakarta.getUTCMonth() === 0 ? nowJakarta.getUTCFullYear() - 1 : nowJakarta.getUTCFullYear();
        const defaultMonth = nowJakarta.getUTCMonth() === 0 ? 12 : nowJakarta.getUTCMonth(); // 1-12, prev month
        const monthStr = body.month || `${defaultYear}-${String(defaultMonth).padStart(2, "0")}`;

        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthStr)) {
            return NextResponse.json({ error: "month must be YYYY-MM" }, { status: 400 });
        }

        const refId = `dep-${monthStr}`;

        // Idempotency check
        const existing = await prisma.journalEntry.findFirst({ where: { referenceId: refId } });
        if (existing) {
            return NextResponse.json({
                success: true,
                idempotent: true,
                message: `Depreciation for ${monthStr} already booked`,
                referenceId: refId,
                journalEntryId: existing.id,
            });
        }

        // Resolve / create required COAs
        let depExpenseCoa = await prisma.chartOfAccount.findFirst({
            where: { OR: [{ code: "OPEX-DEP-01" }, { name: "Depreciation Expense" }] }
        });
        if (!depExpenseCoa) {
            depExpenseCoa = await prisma.chartOfAccount.create({
                data: { code: "OPEX-DEP-01", name: "Depreciation Expense", ledgerGroup: "OPERATIONAL" },
            });
        }
        const accumDepCoa = await prisma.chartOfAccount.findFirst({ where: { code: "AS-06" } });
        if (!accumDepCoa) {
            return NextResponse.json({ error: "AS-06 Accumulated Depreciation COA not found" }, { status: 500 });
        }

        // Calculate total depreciation for the month
        const assets = await prisma.fixedAsset.findMany({ where: { deletedAt: null } });

        const [year, month] = monthStr.split("-").map(Number);
        const monthEnd = new Date(Date.UTC(year, month, 0, 16, 59, 59, 999)); // last day of month, end-of-day Jakarta

        let totalDep = 0;
        const breakdown: { name: string; monthlyDep: number; depreciatedThisMonth: number; alreadyFullyDepreciated: boolean }[] = [];

        for (const asset of assets) {
            // Skip if asset was acquired AFTER the month being booked
            if (asset.acquiredAt > monthEnd) {
                breakdown.push({ name: asset.name, monthlyDep: 0, depreciatedThisMonth: 0, alreadyFullyDepreciated: false });
                continue;
            }

            const monthsTotal = asset.usefulLifeYears * 12;
            const depreciableAmount = asset.acquisitionCost - asset.salvageValue;
            const monthlyDep = depreciableAmount / monthsTotal;

            // Months elapsed from acquisition to monthEnd
            const monthsElapsed =
                (monthEnd.getUTCFullYear() - asset.acquiredAt.getUTCFullYear()) * 12 +
                (monthEnd.getUTCMonth() - asset.acquiredAt.getUTCMonth()) + 1;

            const fullyDepreciated = monthsElapsed > monthsTotal;
            const depreciatedThisMonth = fullyDepreciated ? 0 : monthlyDep;

            totalDep += depreciatedThisMonth;
            breakdown.push({
                name: asset.name,
                monthlyDep,
                depreciatedThisMonth,
                alreadyFullyDepreciated: fullyDepreciated,
            });
        }

        if (totalDep <= 0) {
            return NextResponse.json({
                success: true,
                noop: true,
                message: `No depreciation to book for ${monthStr} (no active assets or all fully depreciated)`,
                referenceId: refId,
                breakdown,
            });
        }

        const totalDepRounded = Math.round(totalDep);

        const entry = await prisma.journalEntry.create({
            data: {
                referenceId: refId,
                date: monthEnd,
                description: `Monthly depreciation — ${monthStr}`,
                lines: {
                    create: [
                        { coaId: depExpenseCoa.id, debit: totalDepRounded, credit: 0 },
                        { coaId: accumDepCoa.id, debit: 0, credit: totalDepRounded },
                    ],
                },
            },
        });

        return NextResponse.json({
            success: true,
            referenceId: refId,
            journalEntryId: entry.id,
            month: monthStr,
            totalDepreciation: totalDepRounded,
            assetsCount: assets.length,
            breakdown,
        }, { status: 201 });
    } catch (error: any) {
        console.error("[Depreciation Cron]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

/**
 * GET — preview only (no posting). Useful for "what would this month's
 * depreciation look like" without committing.
 */
export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const monthParam = searchParams.get("month");

        const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
        const nowJakarta = new Date(Date.now() + JAKARTA_OFFSET_MS);
        const defaultYear = nowJakarta.getUTCMonth() === 0 ? nowJakarta.getUTCFullYear() - 1 : nowJakarta.getUTCFullYear();
        const defaultMonth = nowJakarta.getUTCMonth() === 0 ? 12 : nowJakarta.getUTCMonth();
        const monthStr = monthParam || `${defaultYear}-${String(defaultMonth).padStart(2, "0")}`;

        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthStr)) {
            return NextResponse.json({ error: "month must be YYYY-MM" }, { status: 400 });
        }

        const refId = `dep-${monthStr}`;
        const existing = await prisma.journalEntry.findFirst({ where: { referenceId: refId } });

        const assets = await prisma.fixedAsset.findMany({ where: { deletedAt: null } });
        const [year, month] = monthStr.split("-").map(Number);
        const monthEnd = new Date(Date.UTC(year, month, 0, 16, 59, 59, 999));

        let totalDep = 0;
        const breakdown = assets.map(asset => {
            if (asset.acquiredAt > monthEnd) return { name: asset.name, depreciatedThisMonth: 0, status: "future" };

            const monthsTotal = asset.usefulLifeYears * 12;
            const depreciableAmount = asset.acquisitionCost - asset.salvageValue;
            const monthlyDep = depreciableAmount / monthsTotal;
            const monthsElapsed =
                (monthEnd.getUTCFullYear() - asset.acquiredAt.getUTCFullYear()) * 12 +
                (monthEnd.getUTCMonth() - asset.acquiredAt.getUTCMonth()) + 1;
            const fullyDepreciated = monthsElapsed > monthsTotal;
            const dep = fullyDepreciated ? 0 : monthlyDep;
            totalDep += dep;
            return {
                name: asset.name,
                category: asset.category,
                acquisitionCost: asset.acquisitionCost,
                monthsElapsed,
                monthsTotal,
                depreciatedThisMonth: Math.round(dep),
                status: fullyDepreciated ? "fully_depreciated" : "active",
            };
        });

        return NextResponse.json({
            month: monthStr,
            referenceId: refId,
            alreadyBooked: !!existing,
            existingJournalEntryId: existing?.id ?? null,
            previewTotal: Math.round(totalDep),
            assetsCount: assets.length,
            breakdown,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
