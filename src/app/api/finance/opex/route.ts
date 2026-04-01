import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const expenses = await prisma.expense.findMany({
            where: { deletedAt: null },
            orderBy: { date: 'desc' }
        });
        return NextResponse.json(expenses);
    } catch (error) {
        console.error("Failed to fetch expenses:", error);
        return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const data = await request.json();

        // Validation
        if (!data.ledgerGroup || !data.accountName || !data.amount) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const date = data.date ? new Date(data.date) : new Date();
        const amount = parseFloat(data.amount);

        // Find or create dynamic COA for the free text expense category
        const coaCode = `OPEX-${data.accountName.substring(0,4).toUpperCase()}-${Math.floor(Math.random()*1000)}`;
        let coa = await prisma.chartOfAccount.findFirst({
            where: { name: data.accountName, ledgerGroup: data.ledgerGroup }
        });
        if (!coa) {
            coa = await prisma.chartOfAccount.create({
                data: {
                    code: coaCode,
                    name: data.accountName,
                    ledgerGroup: data.ledgerGroup
                }
            });
        }

        const expense = await prisma.$transaction(async (tx) => {
            const exp = await tx.expense.create({
                data: {
                    date,
                    ledgerGroup: data.ledgerGroup, // "OPERATIONAL", "MARKETING", "HR", "ASSET"
                    accountName: data.accountName,
                    coaId: coa.id,
                    amount,
                    description: data.description || "",
                }
            });

            const cashCoa = await tx.chartOfAccount.findUnique({ where: { code: "CASH-01" } }) || await tx.chartOfAccount.create({ data: { code: "CASH-01", name: "Cash & Bank", ledgerGroup: "CASH" } });

            await tx.journalEntry.create({
                data: {
                    date,
                    referenceId: exp.id,
                    description: `Expense: ${exp.accountName}`,
                    lines: {
                        create: [
                            { coaId: coa.id, debit: amount, credit: 0 },
                            { coaId: cashCoa.id, debit: 0, credit: amount }
                        ]
                    }
                }
            });

            return exp;
        });

        return NextResponse.json(expense, { status: 201 });
    } catch (error) {
        console.error("Failed to create expense:", error);
        return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
    }
}
