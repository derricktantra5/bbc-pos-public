export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        // Get all Moka sync journal entries (revenue data)
        const journals = await prisma.journalEntry.findMany({
            where: { referenceId: { startsWith: "moka-sync-" } },
            include: { lines: true },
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
            const revenue = j.lines.find(l => l.credit > 0 && l.debit === 0)?.credit || 0;
            const cogs = j.lines.find(l => l.debit > 0 && l !== j.lines[0])?.debit || 0;

            return {
                date: j.date.toISOString(),
                referenceId: j.referenceId || "",
                description: j.description,
                revenue,
                cogs,
                itemCount: countMap.get(j.referenceId || "") || 0,
            };
        });

        return NextResponse.json(history);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
