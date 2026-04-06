export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    // Ensure Base COAs exist
    const systemCoas = [
        { code: "CASH-01", name: "Cash & Bank", ledgerGroup: "CASH" },
        { code: "REV-01", name: "Sales Revenue", ledgerGroup: "REVENUE" },
        { code: "COGS-01", name: "Cost of Goods Sold", ledgerGroup: "COGS" },
        { code: "INV-01", name: "Inventory Asset", ledgerGroup: "ASSET" },
        { code: "TAX-01", name: "Tax Payable", ledgerGroup: "LIABILITY" },
        { code: "DISC-01", name: "Sales Discount", ledgerGroup: "REVENUE_CONTRA" },
        { code: "EQ-01", name: "Owner Equity", ledgerGroup: "EQUITY" }
    ];

    for (const coa of systemCoas) {
        await prisma.chartOfAccount.upsert({
            where: { code: coa.code },
            update: {},
            create: coa
        });
    }

    const cashCoa = await prisma.chartOfAccount.findUnique({ where: { code: "CASH-01" } });
    const revCoa = await prisma.chartOfAccount.findUnique({ where: { code: "REV-01" } });
    const cogsCoa = await prisma.chartOfAccount.findUnique({ where: { code: "COGS-01" } });
    const invCoa = await prisma.chartOfAccount.findUnique({ where: { code: "INV-01" } });
    const taxCoa = await prisma.chartOfAccount.findUnique({ where: { code: "TAX-01" } });
    const discCoa = await prisma.chartOfAccount.findUnique({ where: { code: "DISC-01" } });

    if (!cashCoa || !revCoa || !cogsCoa || !invCoa || !taxCoa || !discCoa) {
        return NextResponse.json({ error: "Missing Base COAs" }, { status: 500 });
    }

    // 1. Sync Transactions
    const transactions = await prisma.transaction.findMany({
        include: { items: true }
    });

    let syncedTxCount = 0;
    for (const t of transactions) {
        const existingEntry = await prisma.journalEntry.findFirst({
            where: { referenceId: t.id, description: { contains: "POS Sale" } }
        });
        if (existingEntry) continue;

        // Create Double-Entry Journal for Sales
        // Debit: Cash (totalGross)
        // Debit: Discount (discountAmount)
        // Credit: Revenue (totalGross - taxAmount + discountAmount = base subtotal)
        // Credit: Tax Payable (taxAmount)
        
        // Debit: COGS (cogsTotal)
        // Credit: Inventory (cogsTotal)

        const lines = [];

        // Cash component
        lines.push({ coaId: cashCoa.id, debit: t.totalGross, credit: 0 });

        if ((t.discountAmount || 0) > 0) {
            lines.push({ coaId: discCoa.id, debit: t.discountAmount, credit: 0 });
        }

        const grossRevenue = t.totalGross - (t.taxAmount || 0) + (t.discountAmount || 0);

        lines.push({ coaId: revCoa.id, debit: 0, credit: grossRevenue });

        if ((t.taxAmount || 0) > 0) {
            lines.push({ coaId: taxCoa.id, debit: 0, credit: t.taxAmount });
        }

        if (t.cogsTotal > 0) {
            lines.push({ coaId: cogsCoa.id, debit: t.cogsTotal, credit: 0 });
            lines.push({ coaId: invCoa.id, debit: 0, credit: t.cogsTotal });
        }

        await prisma.journalEntry.create({
            data: {
                date: t.createdAt,
                referenceId: t.id,
                description: `POS Sale - ${t.id.slice(-6)}`,
                lines: { create: lines }
            }
        });
        syncedTxCount++;
    }

    // 2. Sync Expenses
    const expenses = await prisma.expense.findMany({
        include: { coa: true }
    });

    let syncedExpCount = 0;
    for (const exp of expenses) {
        const existingEntry = await prisma.journalEntry.findFirst({
            where: { referenceId: exp.id, description: { contains: "Expense" } }
        });
        if (existingEntry) continue;

        const coaId = exp.coa?.id || exp.coaId;
        if (!coaId) continue; // Skip if no COA linked

        await prisma.journalEntry.create({
            data: {
                date: exp.date,
                referenceId: exp.id,
                description: `Expense: ${exp.description || exp.coa?.name || "Unknown"}`,
                lines: {
                    create: [
                        { coaId: coaId, debit: exp.amount, credit: 0 },
                        { coaId: cashCoa.id, debit: 0, credit: exp.amount }
                    ]
                }
            }
        });
        syncedExpCount++;
    }

    // 3. Sync Payrolls
    const hrCoa = await prisma.chartOfAccount.findFirst({ where: { code: "HR-01" } });
    const payrolls = await prisma.payroll.findMany();
    let syncedPayCount = 0;
    
    if (hrCoa) {
        for (const p of payrolls) {
            const existingEntry = await prisma.journalEntry.findFirst({
                where: { referenceId: p.id, description: { contains: "Payroll" } }
            });
            if (existingEntry) continue;

            await prisma.journalEntry.create({
                data: {
                    date: p.date,
                    referenceId: p.id,
                    description: `Payroll - ${p.id.slice(-6)}`,
                    lines: {
                        create: [
                            { coaId: hrCoa.id, debit: p.netSalary, credit: 0 },
                            { coaId: cashCoa.id, debit: 0, credit: p.netSalary }
                        ]
                    }
                }
            });
            syncedPayCount++;
        }
    }

    return NextResponse.json({ 
        success: true, 
        syncedTransactions: syncedTxCount,
        syncedExpenses: syncedExpCount,
        syncedPayrolls: syncedPayCount
    });
}
