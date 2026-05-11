export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const from = searchParams.get("from"); // YYYY-MM-DD
        const to = searchParams.get("to");
        const coaCode = searchParams.get("coa"); // filter by COA code
        const search = searchParams.get("search"); // description contains
        const page = Math.max(1, Number(searchParams.get("page") || 1));
        const pageSize = Math.min(200, Math.max(10, Number(searchParams.get("pageSize") || 50)));

        const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
        const where: any = {};
        if (from || to) {
            where.date = {};
            if (from) {
                const [y, m, d] = from.split("-").map(Number);
                where.date.gte = new Date(Date.UTC(y, m - 1, d) - JAKARTA_OFFSET_MS);
            }
            if (to) {
                const [y, m, d] = to.split("-").map(Number);
                where.date.lte = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
            }
        }
        if (search) {
            where.description = { contains: search };
        }
        if (coaCode) {
            where.lines = { some: { coa: { code: coaCode } } };
        }

        const [total, journals] = await Promise.all([
            prisma.journalEntry.count({ where }),
            prisma.journalEntry.findMany({
                where,
                orderBy: { date: 'desc' },
                include: { lines: { include: { coa: true } } },
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
        ]);

        return NextResponse.json({
            journals,
            page,
            pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
        });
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
