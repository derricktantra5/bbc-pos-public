export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        // Get all Moka sync journal entries (both moka-sync-* and moka-journal-*)
        const journals = await prisma.journalEntry.findMany({
            where: { description: { startsWith: "Moka POS Sales" } },
            include: { lines: { include: { coa: { select: { code: true } } } } },
            orderBy: { date: "desc" },
        });

        // Get stock ledger deduction counts per sync
        const ledgerCounts = await prisma.stockLedger.groupBy({
            by: ["referenceId"],
            where: { transactionType: "MOKA_SALE" },
            _count: { id: true },
        });
        const countMap = new Map(ledgerCounts.map(l => [l.referenceId, l._count.id]));

        const history = journals.map(j => {
            // Revenue = credit on REV-01
            const revLine = j.lines.find(l => l.coa.code === "REV-01");
            const revenue = revLine?.credit || 0;
            // COGS = debit on COGS-01
            const cogsLine = j.lines.find(l => l.coa.code === "COGS-01");
            const cogs = cogsLine?.debit || 0;
            // Map referenceId for stock ledger count (moka-journal-* → moka-sync-*)
            const syncRef = j.referenceId?.replace("moka-journal-", "moka-sync-") || "";

            return {
                date: j.date.toISOString(),
                referenceId: syncRef,
                description: j.description,
                revenue,
                cogs,
                itemCount: countMap.get(syncRef) || 0,
            };
        });

        return NextResponse.json(history);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
