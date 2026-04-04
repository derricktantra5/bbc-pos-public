import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const monthParam = searchParams.get("month");
        const fromParam = searchParams.get("from");
        const toParam = searchParams.get("to");

        // Jakarta = UTC+7
        const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
        let startDate: Date;
        let endDate: Date;

        if (fromParam && toParam) {
            const [sy, sm, sd] = fromParam.split("-").map(Number);
            const [ey, em, ed] = toParam.split("-").map(Number);
            startDate = new Date(Date.UTC(sy, sm - 1, sd) - JAKARTA_OFFSET_MS);
            endDate = new Date(Date.UTC(ey, em - 1, ed, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
        } else if (monthParam) {
            const [year, month] = monthParam.split("-").map(Number);
            startDate = new Date(Date.UTC(year, month - 1, 1) - JAKARTA_OFFSET_MS);
            const lastDay = new Date(year, month, 0).getDate();
            endDate = new Date(Date.UTC(year, month - 1, lastDay, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
        } else {
            const now = new Date(Date.now() + JAKARTA_OFFSET_MS);
            const y = now.getUTCFullYear(), m = now.getUTCMonth();
            startDate = new Date(Date.UTC(y, m, 1) - JAKARTA_OFFSET_MS);
            const lastDay = new Date(y, m + 1, 0).getDate();
            endDate = new Date(Date.UTC(y, m, lastDay, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
        }

        const dateFilter = {
            gte: startDate,
            lte: endDate,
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
