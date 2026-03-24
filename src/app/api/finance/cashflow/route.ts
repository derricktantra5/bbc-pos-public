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

        // 1. Get CASH account
        const cashCoa = await prisma.chartOfAccount.findFirst({ where: { code: "CASH-01" } });
        if (!cashCoa) {
            return NextResponse.json({ error: "Cash Account not configured" }, { status: 500 });
        }

        // 2. Fetch Journal Lines hitting CASH-01
        const cashLines = await prisma.journalLine.findMany({
            where: {
                coaId: cashCoa.id,
                journalEntry: { date: dateFilter }
            },
            include: {
                journalEntry: {
                    include: {
                        lines: {
                            include: { coa: true }
                        }
                    }
                }
            }
        });

        let totalInflows = 0;
        let outflowPO = 0;
        let outflowOpex = 0;
        let outflowAssets = 0;
        let outflowPayroll = 0;

        for (const line of cashLines) {
            // Cash increases via Debit, decreases via Credit
            if (line.debit > 0) {
                totalInflows += line.debit;
            } else if (line.credit > 0) {
                const amount = line.credit;
                
                // Find offsetting account to classify outflow
                const offsettingLines = line.journalEntry.lines.filter(l => l.id !== line.id && l.debit > 0);
                
                let classified = false;
                for (const off of offsettingLines) {
                    if (off.coa.ledgerGroup === "OPERATIONAL" || off.coa.ledgerGroup === "MARKETING") {
                        // Opex
                        outflowOpex += (off.debit / amount) * amount;
                        classified = true;
                    } else if (off.coa.ledgerGroup === "HR") {
                        if (line.journalEntry.description.toLowerCase().includes("payroll")) {
                            outflowPayroll += (off.debit / amount) * amount;
                        } else {
                            outflowOpex += (off.debit / amount) * amount;
                        }
                        classified = true;
                    } else if (off.coa.ledgerGroup === "ASSET" && off.coa.code !== "INV-01") {
                        outflowAssets += (off.debit / amount) * amount;
                        classified = true;
                    } else if ((off.coa.ledgerGroup === "LIABILITY" && line.journalEntry.description.toLowerCase().includes("po")) || off.coa.code === "INV-01") {
                        outflowPO += (off.debit / amount) * amount;
                        classified = true;
                    }
                }

                // Fallback for untagged credits
                if (!classified) {
                    if (line.journalEntry.description.toLowerCase().includes("purchase") || line.journalEntry.description.toLowerCase().includes("po")) {
                        outflowPO += amount;
                    } else if (line.journalEntry.description.toLowerCase().includes("payroll")) {
                        outflowPayroll += amount;
                    } else if (line.journalEntry.description.toLowerCase().includes("asset")) {
                        outflowAssets += amount;
                    } else {
                        outflowOpex += amount; // default
                    }
                }
            }
        }

        const totalOutflows = outflowPO + outflowOpex + outflowAssets + outflowPayroll;
        const netCashflow = totalInflows - totalOutflows;

        return NextResponse.json({
            period: {
                start: startDate.toISOString(),
                end: endDate.toISOString()
            },
            inflows: {
                sales: totalInflows, // Assuming all inflows currently are sales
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
        console.error("Failed to generate Ledger Cashflow Statement:", error);
        return NextResponse.json(
            { error: "Failed to generate Cashflow Statement" },
            { status: 500 }
        );
    }
}