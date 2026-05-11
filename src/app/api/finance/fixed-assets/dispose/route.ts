export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/finance/fixed-assets/dispose
 *
 * Dispose / write-off a fixed asset (sold, broken, lost, donated).
 * Calculates remaining NBV at disposal date and posts journal:
 *   Dr CASH-01 (sale proceeds, if any)
 *   Dr AS-06 Accumulated Depreciation (clear depreciation already recognized)
 *   Cr AS-05 Fixed Assets — Cost (clear the asset cost)
 *   Dr/Cr OPEX-LOSS-DISP-01 / OTHER-INC-DISP-01 (gain or loss to balance)
 *
 * Body:
 *   {
 *     assetId: string,
 *     disposalDate: "YYYY-MM-DD",  // defaults to today
 *     salePrice?: number,           // 0 if not sold (write-off)
 *     reason?: string               // free-text explanation
 *   }
 */
export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { assetId, disposalDate, salePrice, reason } = body;
        if (!assetId) return NextResponse.json({ error: "assetId required" }, { status: 400 });

        const asset = await prisma.fixedAsset.findUnique({ where: { id: assetId } });
        if (!asset) return NextResponse.json({ error: "Asset not found" }, { status: 404 });
        if (asset.deletedAt) return NextResponse.json({ error: "Asset already disposed" }, { status: 400 });

        const dispDate = disposalDate ? new Date(disposalDate) : new Date();
        const sale = Number(salePrice) || 0;

        // Calculate accumulated depreciation up to disposal date
        const monthsTotal = asset.usefulLifeYears * 12;
        const depreciableAmount = asset.acquisitionCost - asset.salvageValue;
        const monthlyDep = depreciableAmount / monthsTotal;
        const monthsElapsed = Math.max(0, Math.min(monthsTotal,
            (dispDate.getUTCFullYear() - asset.acquiredAt.getUTCFullYear()) * 12 +
            (dispDate.getUTCMonth() - asset.acquiredAt.getUTCMonth()) + 1
        ));
        const accumulatedDep = Math.round(monthlyDep * monthsElapsed);
        const netBookValue = asset.acquisitionCost - accumulatedDep;
        const gainLoss = sale - netBookValue; // positive = gain, negative = loss

        // Resolve required COAs
        const [costCoa, accumCoa, cashCoa] = await Promise.all([
            prisma.chartOfAccount.findFirst({ where: { code: "AS-05" } }),
            prisma.chartOfAccount.findFirst({ where: { code: "AS-06" } }),
            prisma.chartOfAccount.findFirst({ where: { code: "CASH-01" } }),
        ]);
        if (!costCoa || !accumCoa) {
            return NextResponse.json({ error: "AS-05 / AS-06 COA missing" }, { status: 500 });
        }

        // Resolve gain/loss COAs (create on demand)
        let gainCoa = await prisma.chartOfAccount.findFirst({ where: { code: "OTHER-INC-DISP-01" } });
        if (!gainCoa) {
            gainCoa = await prisma.chartOfAccount.create({
                data: { code: "OTHER-INC-DISP-01", name: "Gain on Asset Disposal", ledgerGroup: "REVENUE" },
            });
        }
        let lossCoa = await prisma.chartOfAccount.findFirst({ where: { code: "OPEX-LOSS-DISP-01" } });
        if (!lossCoa) {
            lossCoa = await prisma.chartOfAccount.create({
                data: { code: "OPEX-LOSS-DISP-01", name: "Loss on Asset Disposal", ledgerGroup: "OPERATIONAL" },
            });
        }

        const refId = `disposal-${asset.id.substring(0, 8)}-${dispDate.toISOString().slice(0, 10)}`;

        const result = await prisma.$transaction(async (tx) => {
            // Build balanced journal lines
            const lines: { coaId: string; debit: number; credit: number }[] = [];

            // 1. Clear accumulated depreciation (debit AS-06 to remove the credit balance)
            if (accumulatedDep > 0) {
                lines.push({ coaId: accumCoa.id, debit: accumulatedDep, credit: 0 });
            }
            // 2. Clear cost (credit AS-05 to remove the debit balance)
            lines.push({ coaId: costCoa.id, debit: 0, credit: asset.acquisitionCost });
            // 3. Cash inflow if sold
            if (sale > 0 && cashCoa) {
                lines.push({ coaId: cashCoa.id, debit: sale, credit: 0 });
            }
            // 4. Gain or loss to balance
            if (gainLoss > 0) {
                lines.push({ coaId: gainCoa.id, debit: 0, credit: gainLoss });
            } else if (gainLoss < 0) {
                lines.push({ coaId: lossCoa.id, debit: -gainLoss, credit: 0 });
            }

            const je = await tx.journalEntry.create({
                data: {
                    date: dispDate,
                    description: `Asset Disposal: ${asset.name}${reason ? ` — ${reason}` : ""}${sale > 0 ? ` (sold @ Rp ${sale.toLocaleString("id-ID")})` : " (write-off)"}`,
                    referenceId: refId,
                    lines: { create: lines },
                },
            });

            // Soft-delete asset
            await tx.fixedAsset.update({
                where: { id: assetId },
                data: { deletedAt: dispDate, notes: `${asset.notes || ""}\n[Disposed ${dispDate.toISOString().slice(0, 10)}] ${reason || "no reason"}`.trim() },
            });

            return { journalEntryId: je.id };
        });

        return NextResponse.json({
            success: true,
            assetId: asset.id,
            assetName: asset.name,
            disposalDate: dispDate.toISOString(),
            acquisitionCost: asset.acquisitionCost,
            accumulatedDep,
            netBookValue,
            salePrice: sale,
            gainLoss,
            referenceId: refId,
            ...result,
        }, { status: 201 });
    } catch (error: any) {
        console.error("[Asset Disposal]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
