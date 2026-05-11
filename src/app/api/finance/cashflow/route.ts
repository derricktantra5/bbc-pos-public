import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const monthParam = searchParams.get("month");
        const fromParam = searchParams.get("from");
        const toParam = searchParams.get("to");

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

        // 1. Get all CASH accounts (BCA, Mandiri, etc — any with ledgerGroup="CASH")
        const cashCoas = await prisma.chartOfAccount.findMany({ where: { ledgerGroup: "CASH" } });
        if (cashCoas.length === 0) {
            return NextResponse.json({ error: "No CASH accounts configured" }, { status: 500 });
        }

        // 2. Fetch Journal Lines hitting any CASH account
        const cashLines = await prisma.journalLine.findMany({
            where: {
                coaId: { in: cashCoas.map(c => c.id) },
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

        let inflowSales = 0;
        let inflowOpening = 0;
        let inflowOther = 0;
        let outflowPO = 0;
        let outflowOpex = 0;
        let outflowAssets = 0;
        let outflowPayroll = 0;
        let outflowWithdrawal = 0;

        for (const line of cashLines) {
            const desc = (line.journalEntry.description || "").toLowerCase();
            const isOpening = desc.includes("opening balance") || desc.includes("modal awal") || desc.includes("inject capital");

            // Cash increases via Debit, decreases via Credit
            if (line.debit > 0) {
                if (isOpening) {
                    inflowOpening += line.debit;
                } else if (desc.includes("moka") || desc.includes("sales") || desc.includes("penjualan")) {
                    inflowSales += line.debit;
                } else {
                    inflowOther += line.debit;
                }
            } else if (line.credit > 0) {
                if (desc.includes("withdraw") || desc.includes("dividen")) {
                    outflowWithdrawal += line.credit;
                    continue;
                }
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

        const totalInflows = inflowSales + inflowOpening + inflowOther;
        const totalOutflows = outflowPO + outflowOpex + outflowAssets + outflowPayroll + outflowWithdrawal;
        const netCashflow = totalInflows - totalOutflows;

        return NextResponse.json({
            period: {
                start: startDate.toISOString(),
                end: endDate.toISOString()
            },
            inflows: {
                sales: inflowSales,
                openingBalance: inflowOpening,
                other: inflowOther,
                total: totalInflows
            },
            outflows: {
                purchaseOrders: outflowPO,
                opex: outflowOpex,
                assets: outflowAssets,
                payroll: outflowPayroll,
                withdrawal: outflowWithdrawal,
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