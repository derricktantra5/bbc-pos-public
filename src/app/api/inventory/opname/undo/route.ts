export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/inventory/opname/undo — Undo the most recent opname batch
export async function POST() {
    try {
        // Find the latest opname batch (all records within 10 seconds of the newest)
        const newest = await prisma.stockOpname.findFirst({ orderBy: { date: "desc" } });
        if (!newest) return NextResponse.json({ error: "No opname to undo" }, { status: 404 });

        const batchStart = new Date(newest.date.getTime() - 10000); // 10 sec window
        const batchEnd = new Date(newest.date.getTime() + 1000);

        const opnames = await prisma.stockOpname.findMany({
            where: { date: { gte: batchStart, lte: batchEnd }, locationId: newest.locationId },
            include: { inventoryItem: { select: { name: true } } },
        });

        if (opnames.length === 0) return NextResponse.json({ error: "No opname batch found" }, { status: 404 });

        await prisma.$transaction(async (tx) => {
            // 1. Restore stock to systemQty
            for (const op of opnames) {
                await tx.stock.updateMany({
                    where: { locationId: op.locationId, inventoryItemId: op.inventoryItemId },
                    data: { quantity: op.systemQty },
                });
            }

            // 2. Delete stock ledger entries
            const opIds = opnames.map(o => o.id);
            await tx.stockLedger.deleteMany({ where: { referenceId: { in: opIds } } });

            // 3. Delete batched expense + journals (referenceId starts with "opname-")
            const dateStr = newest.date.toISOString().slice(0, 10);
            const dayStart = new Date(dateStr + "T00:00:00Z");
            const dayEnd = new Date(dateStr + "T23:59:59Z");

            const batchJournals = await tx.journalEntry.findMany({
                where: { referenceId: { startsWith: "opname-" }, date: { gte: dayStart, lte: dayEnd } },
            });
            for (const j of batchJournals) {
                await tx.journalLine.deleteMany({ where: { journalEntryId: j.id } });
                await tx.journalEntry.delete({ where: { id: j.id } });
            }

            await tx.expense.deleteMany({
                where: { description: { startsWith: "Stock Opname" }, date: { gte: dayStart, lte: dayEnd } },
            });

            // 4. Merge undo data into existing draft (existing wins to preserve barista's in-progress work)
            const undoData: Record<string, number> = {};
            for (const op of opnames) {
                undoData[op.inventoryItemId] = op.physicalQty;
            }
            const existingDraft = await tx.opnameDraft.findUnique({ where: { locationId: newest.locationId } });
            const existingData = (existingDraft?.data as Record<string, number>) || {};
            const merged = { ...undoData, ...existingData };
            await tx.opnameDraft.upsert({
                where: { locationId: newest.locationId },
                create: { locationId: newest.locationId, data: merged, savedAt: new Date() },
                update: { data: merged, savedAt: new Date() },
            });

            // 5. Delete opname records
            await tx.stockOpname.deleteMany({ where: { id: { in: opIds } } });
        });

        return NextResponse.json({
            success: true,
            undone: opnames.length,
            date: newest.date.toISOString(),
        });
    } catch (error: any) {
        console.error("[Opname Undo]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
