import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';
import { startOfMonth, endOfMonth, startOfDay, endOfDay } from "date-fns";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const monthParam = searchParams.get("month"); // Format: YYYY-MM

        let startDate: Date;
        let endDate: Date;

        if (monthParam) {
            const [year, month] = monthParam.split("-").map(Number);
            const targetDate = new Date(year, month - 1, 1);
            startDate = startOfMonth(targetDate);
            endDate = endOfMonth(targetDate);
        } else {
            const today = new Date();
            startDate = startOfMonth(today);
            endDate = endOfMonth(today);
        }

        const dateFilter = {
            gte: startOfDay(startDate),
            lte: endOfDay(endDate),
        };

        // 1. Fetch Revenue & COGS from Transactions
        const transactions = await prisma.transaction.findMany({
            where: { createdAt: dateFilter }
        });

        const grossRevenue = transactions.reduce((sum, t) => sum + t.totalGross, 0);
        const totalCogs = transactions.reduce((sum, t) => sum + t.cogsTotal, 0);
        const grossProfit = grossRevenue - totalCogs;

        // 2. Fetch Operating Expenses
        // Note: HR is calculated as normal OPEX HR + Payroll Net Salaries
        const expenses = await prisma.expense.findMany({
            where: { date: dateFilter }
        });

        let opexOperational = 0;
        let opexMarketing = 0;
        let opexHrManual = 0;
        let assetExpenditure = 0;

        expenses.forEach(exp => {
            if (exp.ledgerGroup === "OPERATIONAL") opexOperational += exp.amount;
            else if (exp.ledgerGroup === "MARKETING") opexMarketing += exp.amount;
            else if (exp.ledgerGroup === "HR") opexHrManual += exp.amount;
            else if (exp.ledgerGroup === "ASSET") assetExpenditure += exp.amount;
            // ASSET is not included in Net Profit but returned for UI clarity if needed
        });

        // 3. Fetch Payrolls for HR Expense synthesis
        const payrolls = await prisma.payroll.findMany({
            where: { date: dateFilter }
        });

        const totalPayroll = payrolls.reduce((sum, p) => sum + p.netSalary, 0);
        const totalHrExpense = opexHrManual + totalPayroll;

        const totalOpex = opexOperational + opexMarketing + totalHrExpense;

        // 4. Calculate Net Profit
        const netProfit = grossProfit - totalOpex;

        return NextResponse.json({
            period: {
                start: startDate.toISOString(),
                end: endDate.toISOString()
            },
            revenue: {
                gross: grossRevenue,
                cogs: totalCogs,
                grossProfit: grossProfit
            },
            opex: {
                operational: opexOperational,
                marketing: opexMarketing,
                hr: {
                    manual: opexHrManual,
                    payroll: totalPayroll,
                    total: totalHrExpense
                },
                total: totalOpex
            },
            netProfit: netProfit,
            // Info only, doesn't affect P&L
            assetExpenditure: assetExpenditure
        });

    } catch (error) {
        console.error("Failed to generate Income Statement:", error);
        return NextResponse.json(
            { error: "Failed to generate Income Statement" },
            { status: 500 }
        );
    }
}
