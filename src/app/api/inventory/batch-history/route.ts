export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const ledgerEntries = await prisma.stockLedger.findMany({
            where: {
                transactionType: { in: ["BATCH_INPUT", "BATCH_OUTPUT", "OPNAME_LOSS", "OPNAME_GAIN"] },
            },
            include: {
                inventoryItem: { select: { name: true, unit: true } },
            },
            orderBy: { date: "desc" },
            take: 200,
        });

        // Group batch entries by date
        const batchSummary: Record<string, {
            date: string;
            outputs: { name: string; quantity: number }[];
            inputs: { name: string; quantity: number }[];
        }> = {};

        const opnameSummary: Record<string, {
            date: string;
            items: { name: string; type: string; change: number }[];
        }> = {};

        for (const entry of ledgerEntries) {
            const dateKey = entry.date.toISOString().split("T")[0];
            const itemName = entry.inventoryItem.name;

            if (entry.transactionType === "BATCH_OUTPUT" || entry.transactionType === "BATCH_INPUT") {
                if (!batchSummary[dateKey]) {
                    batchSummary[dateKey] = { date: dateKey, outputs: [], inputs: [] };
                }
                const abs = Math.abs(entry.quantityChange);
                if (entry.transactionType === "BATCH_OUTPUT") {
                    const existing = batchSummary[dateKey].outputs.find(o => o.name === itemName);
                    if (existing) existing.quantity += abs;
                    else batchSummary[dateKey].outputs.push({ name: itemName, quantity: abs });
                } else {
                    const existing = batchSummary[dateKey].inputs.find(o => o.name === itemName);
                    if (existing) existing.quantity += abs;
                    else batchSummary[dateKey].inputs.push({ name: itemName, quantity: abs });
                }
            }

            if (entry.transactionType === "OPNAME_LOSS" || entry.transactionType === "OPNAME_GAIN") {
                if (!opnameSummary[dateKey]) {
                    opnameSummary[dateKey] = { date: dateKey, items: [] };
                }
                opnameSummary[dateKey].items.push({
                    name: itemName,
                    type: entry.transactionType,
                    change: entry.quantityChange,
                });
            }
        }

        return NextResponse.json({
            batchHistory: Object.values(batchSummary).sort((a, b) => b.date.localeCompare(a.date)),
            opnameHistory: Object.values(opnameSummary).sort((a, b) => b.date.localeCompare(a.date)),
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
