import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { startOfMonth, endOfMonth, startOfDay, endOfDay } from "date-fns";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const monthParam = searchParams.get("month"); 
        const fromParam = searchParams.get("from");
        const toParam = searchParams.get("to");

        let startDate: Date;
        let endDate: Date;

        if (fromParam && toParam) {
            startDate = new Date(fromParam);
            endDate = new Date(toParam);
        } else if (monthParam) {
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

        // 1. Parse Purely from the Ledger
        const lines = await prisma.journalLine.findMany({
            where: {
                journalEntry: { date: dateFilter }
            },
            include: { coa: true }
        });

        let grossRevenue = 0;
        let totalDiscounts = 0;
        let totalCogs = 0;
        let opexOperational = 0;
        let opexMarketing = 0;
        let opexHrManual = 0;
        let assetExpenditure = 0;

        for (const line of lines) {
            const group = line.coa.ledgerGroup;
            const balance = line.credit - line.debit; // Credit-normal logic (Revenue is positive)
            const debitBalance = line.debit - line.credit; // Debit-normal logic (Expense/Asset is positive)

            if (group === "REVENUE") {
                grossRevenue += balance;
            } else if (group === "REVENUE_CONTRA") {
                totalDiscounts += debitBalance;
            } else if (group === "COGS") {
                totalCogs += debitBalance;
            } else if (group === "OPERATIONAL") {
                opexOperational += debitBalance;
            } else if (group === "MARKETING") {
                opexMarketing += debitBalance;
            } else if (group === "HR") {
                opexHrManual += debitBalance;
            } else if (group === "ASSET" && line.coa.code !== "INV-01" && line.coa.code !== "CASH-01") {
                assetExpenditure += debitBalance;
            }
        }

        const netRevenue = grossRevenue - totalDiscounts;
        const grossProfit = netRevenue - totalCogs;
        const totalOpex = opexOperational + opexMarketing + opexHrManual;
        const netProfit = grossProfit - totalOpex;

        return NextResponse.json({
            period: {
                start: startDate.toISOString(),
                end: endDate.toISOString()
            },
            revenue: {
                gross: grossRevenue,
                discounts: totalDiscounts,
                net: netRevenue,
                cogs: totalCogs,
                grossProfit: grossProfit
            },
            opex: {
                operational: opexOperational,
                marketing: opexMarketing,
                hr: {
                    manual: opexHrManual, // Merged
                    payroll: 0,
                    total: opexHrManual
                },
                total: totalOpex
            },
            netProfit: netProfit,
            assetExpenditure: assetExpenditure
        });

    } catch (error) {
        console.error("Failed to generate Ledger Income Statement:", error);
        return NextResponse.json(
            { error: "Failed to generate Income Statement" },
            { status: 500 }
        );
    }
}
