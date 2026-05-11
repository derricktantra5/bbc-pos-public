export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/finance/reconcile-bank/match
 * Manual match a statement entry to a journal line.
 * Body: { entryId, journalLineId } | { entryId, unmatch: true }
 */
export async function POST(req: Request) {
    try {
        const { entryId, journalLineId, unmatch } = await req.json();
        if (!entryId) return NextResponse.json({ error: "entryId required" }, { status: 400 });

        if (unmatch) {
            await prisma.bankStatementEntry.update({
                where: { id: entryId },
                data: { matchedJournalLineId: null, matchedAt: null },
            });
            return NextResponse.json({ success: true, unmatched: entryId });
        }

        if (!journalLineId) return NextResponse.json({ error: "journalLineId required" }, { status: 400 });

        await prisma.bankStatementEntry.update({
            where: { id: entryId },
            data: { matchedJournalLineId: journalLineId, matchedAt: new Date() },
        });
        return NextResponse.json({ success: true, matched: { entryId, journalLineId } });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
