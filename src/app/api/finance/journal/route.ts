export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const journals = await prisma.journalEntry.findMany({
            orderBy: { date: 'desc' },
            include: {
                lines: {
                    include: { coa: true }
                }
            },
            take: 100
        });
        return NextResponse.json(journals);
    } catch (error) {
        console.error("Failed to fetch journals:", error);
        return NextResponse.json({ error: "Failed to fetch journals" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const data = await request.json();

        // Validation
        if (!data.description || !data.lines || data.lines.length < 2) {
            return NextResponse.json({ error: "Description and at least 2 lines are required" }, { status: 400 });
        }

        let totalDebit = 0;
        let totalCredit = 0;

        for (const line of data.lines) {
            totalDebit += (line.debit || 0);
            totalCredit += (line.credit || 0);
        }

        if (totalDebit !== totalCredit) {
            return NextResponse.json({ error: `Journal must balance. Debits: ${totalDebit}, Credits: ${totalCredit}` }, { status: 400 });
        }

        const date = data.date ? new Date(data.date) : new Date();

        const journal = await prisma.journalEntry.create({
            data: {
                date,
                description: `Manual: ${data.description}`,
                referenceId: `MAN-${Date.now()}`,
                lines: {
                    create: data.lines.map((l: any) => ({
                        coaId: l.coaId,
                        debit: l.debit || 0,
                        credit: l.credit || 0
                    }))
                }
            },
            include: {
                lines: { include: { coa: true } }
            }
        });

        return NextResponse.json(journal, { status: 201 });
    } catch (error) {
        console.error("Failed to create journal entry:", error);
        return NextResponse.json({ error: "Failed to create journal entry" }, { status: 500 });
    }
}
