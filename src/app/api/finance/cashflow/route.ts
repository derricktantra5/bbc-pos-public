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

        // 1. INFLOWS: Revenue from Sales
        const transactions = await prisma.transaction.findMany({
            where: { createdAt: dateFilter }
        });
        const totalInflows = transactions.reduce((sum, t) => sum + t.totalGross, 0);

        // 2. OUTFLOWS
        // a. Purchase Orders (Supplier Payments)
        const purchaseOrders = await prisma.purchaseOrder.findMany({
            where: {
                date: dateFilter,
                status: "COMPLETED" // assuming cash is paid when PO is completed
            }
        });
        const outflowPO = purchaseOrders.reduce((sum, po) => sum + po.totalAmount, 0);

        // b. Operating Expenses & Assets (Everything manual)
        const expenses = await prisma.expense.findMany({
            where: { date: dateFilter }
        });
        // Split by ledger for better UI breakdown
        let outflowOpex = 0;
        let outflowAssets = 0;
        expenses.forEach(exp => {
            if (exp.ledgerGroup === "ASSET") {
                outflowAssets += exp.amount;
            } else {
                outflowOpex += exp.amount;
            }
        });

        // c. Payroll (Wages paid out)
        const payrolls = await prisma.payroll.findMany({
            where: { date: dateFilter }
        });
        const outflowPayroll = payrolls.reduce((sum, p) => sum + p.netSalary, 0);

        // 3. NET CASHFLOW
        const totalOutflows = outflowPO + outflowOpex + outflowAssets + outflowPayroll;
        const netCashflow = totalInflows - totalOutflows;

        return NextResponse.json({
            period: {
                start: startDate.toISOString(),
                end: endDate.toISOString()
            },
            inflows: {
                sales: totalInflows,
                total: totalInflows
            },
            outflows: {
                purchaseOrders: outflowPO,
                opex: outflowOpex,
                assets: outflowAssets,
                payroll: outflowPayroll,
                total: totalOutflows
            },
            netCashflow: netCashflow
        });

    } catch (error) {
        console.error("Failed to generate Cashflow Statement:", error);
        return NextResponse.json(
            { error: "Failed to generate Cashflow Statement" },
            { status: 500 }
        );
    }
}
