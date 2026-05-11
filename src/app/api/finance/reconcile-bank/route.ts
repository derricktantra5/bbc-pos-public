export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const ID_MONTHS: Record<string, number> = {
    "januari": 1, "februari": 2, "maret": 3, "april": 4, "mei": 5, "juni": 6,
    "juli": 7, "agustus": 8, "september": 9, "oktober": 10, "november": 11, "desember": 12,
};

function parseIndonesianDate(s: string): Date | null {
    // "04 April 2026 01:49:09"
    const m = s.match(/^\s*(\d{1,2})\s+(\w+)\s+(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/);
    if (!m) return null;
    const [, day, monthName, year, hh, mm, ss] = m;
    const month = ID_MONTHS[monthName.toLowerCase()];
    if (!month) return null;
    // Treat as Jakarta time, store in UTC by subtracting 7h
    return new Date(Date.UTC(Number(year), month - 1, Number(day), Number(hh) - 7, Number(mm), Number(ss)));
}

function parseCsvLine(line: string): string[] {
    return line.split(";").map(s => s.trim());
}

/**
 * GET /api/finance/reconcile-bank?cashCoa=CASH-01&from=YYYY-MM-DD&to=YYYY-MM-DD
 * Returns:
 *   - statement entries with match status
 *   - unmatched journal lines for the same period (potential matches)
 *   - aggregate totals: ledger balance, statement balance, diff
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const cashCoa = searchParams.get("cashCoa") || "CASH-01";
        const fromStr = searchParams.get("from");
        const toStr = searchParams.get("to");

        const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
        const where: any = { cashCoaCode: cashCoa };
        if (fromStr || toStr) {
            where.postDate = {};
            if (fromStr) {
                const [y, m, d] = fromStr.split("-").map(Number);
                where.postDate.gte = new Date(Date.UTC(y, m - 1, d) - JAKARTA_OFFSET_MS);
            }
            if (toStr) {
                const [y, m, d] = toStr.split("-").map(Number);
                where.postDate.lte = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
            }
        }

        const statementEntries = await prisma.bankStatementEntry.findMany({
            where,
            orderBy: { postDate: "asc" },
        });

        // Ledger lines for same period & COA
        const coa = await prisma.chartOfAccount.findFirst({ where: { code: cashCoa } });
        let ledgerLines: any[] = [];
        if (coa) {
            const ledgerWhere: any = { coaId: coa.id };
            if (fromStr || toStr) {
                ledgerWhere.journalEntry = { date: {} };
                if (fromStr) {
                    const [y, m, d] = fromStr.split("-").map(Number);
                    ledgerWhere.journalEntry.date.gte = new Date(Date.UTC(y, m - 1, d) - JAKARTA_OFFSET_MS);
                }
                if (toStr) {
                    const [y, m, d] = toStr.split("-").map(Number);
                    ledgerWhere.journalEntry.date.lte = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
                }
            }
            ledgerLines = await prisma.journalLine.findMany({
                where: ledgerWhere,
                include: { journalEntry: { select: { date: true, description: true, referenceId: true } } },
                orderBy: { journalEntry: { date: "asc" } },
            });
        }

        const matchedLineIds = new Set(statementEntries.map(s => s.matchedJournalLineId).filter(Boolean));
        const unmatchedLedger = ledgerLines.filter(l => !matchedLineIds.has(l.id));

        const totalCredit = statementEntries.reduce((s, e) => s + e.creditAmount, 0);
        const totalDebit = statementEntries.reduce((s, e) => s + e.debitAmount, 0);
        const ledgerNet = ledgerLines.reduce((s, l) => s + (l.debit - l.credit), 0);
        const statementNet = totalCredit - totalDebit;

        return NextResponse.json({
            cashCoa,
            statementEntries,
            unmatchedLedger,
            totals: {
                statementCredit: totalCredit,
                statementDebit: totalDebit,
                statementNet,
                ledgerNet,
                diff: ledgerNet - statementNet,
                matched: statementEntries.filter(s => s.matchedJournalLineId).length,
                unmatched: statementEntries.filter(s => !s.matchedJournalLineId).length,
            },
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

/**
 * POST /api/finance/reconcile-bank — upload CSV
 * Body: { cashCoa: "CASH-01", csvText: "..." }
 * Format: AccountNo;Ccy;PostDate;Remarks;AdditionalDesc;Credit;Debit;CloseBalance
 */
export async function POST(request: Request) {
    try {
        const { cashCoa, csvText, replace = false } = await request.json();
        if (!cashCoa || !csvText) {
            return NextResponse.json({ error: "cashCoa and csvText required" }, { status: 400 });
        }

        const lines = csvText.split(/\r?\n/).filter((l: string) => l.trim());
        if (lines.length === 0) return NextResponse.json({ error: "empty csv" }, { status: 400 });

        // Skip header if exists (detect by "AccountNo" or non-numeric first column)
        const startIdx = /^AccountNo|^"AccountNo/i.test(lines[0]) ? 1 : 0;

        const entries: any[] = [];
        let skipped = 0;
        const errors: string[] = [];

        for (let i = startIdx; i < lines.length; i++) {
            const cols = parseCsvLine(lines[i]);
            if (cols.length < 8) { skipped++; continue; }
            const [accountNo, ccy, postDateStr, remarks, addDesc, creditStr, debitStr, closeBalanceStr] = cols;
            const postDate = parseIndonesianDate(postDateStr);
            if (!postDate) { errors.push(`Line ${i + 1}: invalid date "${postDateStr}"`); skipped++; continue; }
            const credit = Number(creditStr.replace(/,/g, "")) || 0;
            const debit = Number(debitStr.replace(/,/g, "")) || 0;
            const closeBalance = Number(closeBalanceStr.replace(/,/g, "")) || 0;
            entries.push({
                cashCoaCode: cashCoa,
                postDate,
                description: (remarks || addDesc || "").trim(),
                creditAmount: credit,
                debitAmount: debit,
                closeBalance,
            });
        }

        if (entries.length === 0) {
            return NextResponse.json({ error: "no parseable rows", parseErrors: errors.slice(0, 10), skipped }, { status: 400 });
        }

        // Optionally delete existing entries for cashCoa (replace mode)
        if (replace) {
            await prisma.bankStatementEntry.deleteMany({ where: { cashCoaCode: cashCoa } });
        }

        const created = await prisma.bankStatementEntry.createMany({ data: entries, skipDuplicates: true });

        // Auto-match: for each entry, look for journal line with matching amount + close date (±2 days)
        const coa = await prisma.chartOfAccount.findFirst({ where: { code: cashCoa } });
        let autoMatched = 0;
        if (coa) {
            const newEntries = await prisma.bankStatementEntry.findMany({
                where: { cashCoaCode: cashCoa, matchedJournalLineId: null },
            });
            for (const entry of newEntries) {
                const amount = entry.creditAmount > 0 ? entry.creditAmount : entry.debitAmount;
                const isCredit = entry.creditAmount > 0; // money in for customer = ledger debit on cash
                const dayMs = 24 * 60 * 60 * 1000;
                const candidates = await prisma.journalLine.findMany({
                    where: {
                        coaId: coa.id,
                        ...(isCredit ? { debit: { gt: amount * 0.99, lt: amount * 1.01 } } : { credit: { gt: amount * 0.99, lt: amount * 1.01 } }),
                        journalEntry: {
                            date: {
                                gte: new Date(entry.postDate.getTime() - 2 * dayMs),
                                lte: new Date(entry.postDate.getTime() + 2 * dayMs),
                            },
                        },
                    },
                    take: 1,
                });
                if (candidates.length > 0) {
                    await prisma.bankStatementEntry.update({
                        where: { id: entry.id },
                        data: { matchedJournalLineId: candidates[0].id, matchedAt: new Date() },
                    });
                    autoMatched++;
                }
            }
        }

        // Auto-create journal entries for common bank fee/interest patterns (Mandiri/BCA)
        // Patterns: "Biaya Adm" → Bank Charges (OPEX), "Bunga" → Interest Income (REV), "Pajak" → Tax Expense (OPEX)
        let autoJournals = 0;
        if (coa) {
            const stillUnmatched = await prisma.bankStatementEntry.findMany({
                where: { cashCoaCode: cashCoa, matchedJournalLineId: null },
            });
            for (const entry of stillUnmatched) {
                const desc = entry.description.toLowerCase();
                let counterCoa: string | null = null;
                let counterCoaName: string | null = null;
                let counterGroup: string | null = null;

                if (desc.includes("biaya adm") || desc.includes("admin fee") || desc.includes("monthly card charge")) {
                    counterCoaName = "Bank Charges"; counterCoa = "OPEX-BANK-CHG-01"; counterGroup = "OPERATIONAL";
                } else if (desc.includes("bunga") || desc.includes("interest")) {
                    counterCoaName = "Interest Income"; counterCoa = "REV-INTEREST-01"; counterGroup = "REVENUE";
                } else if (desc.includes("pajak") && entry.debitAmount > 0) {
                    counterCoaName = "Bank Tax Expense"; counterCoa = "OPEX-BANK-TAX-01"; counterGroup = "OPERATIONAL";
                }

                if (counterCoa) {
                    let counter = await prisma.chartOfAccount.findFirst({ where: { code: counterCoa } })
                        ?? await prisma.chartOfAccount.create({ data: { code: counterCoa, name: counterCoaName!, ledgerGroup: counterGroup! } });
                    const isInflow = entry.creditAmount > 0;
                    const amount = isInflow ? entry.creditAmount : entry.debitAmount;

                    const linesData = isInflow
                        ? [
                            { coaId: coa.id, debit: amount, credit: 0 },
                            { coaId: counter.id, debit: 0, credit: amount },
                          ]
                        : [
                            { coaId: counter.id, debit: amount, credit: 0 },
                            { coaId: coa.id, debit: 0, credit: amount },
                          ];

                    const je = await prisma.journalEntry.create({
                        data: {
                            date: entry.postDate,
                            referenceId: `bank-recon-${entry.id.substring(0, 8)}`,
                            description: `Auto: ${entry.description.substring(0, 80)}`,
                            lines: { create: linesData },
                        },
                    }).catch(() => null);
                    if (!je) continue;
                    autoJournals++;

                    const cashLine = await prisma.journalLine.findFirst({
                        where: { journalEntryId: je.id, coaId: coa.id },
                    });
                    if (cashLine) {
                        await prisma.bankStatementEntry.update({
                            where: { id: entry.id },
                            data: { matchedJournalLineId: cashLine.id, matchedAt: new Date() },
                        });
                    }
                }
            }
        }

        return NextResponse.json({
            success: true,
            imported: created.count,
            autoMatched,
            autoJournals,
            skipped,
            parseErrors: errors.slice(0, 10),
        }, { status: 201 });
    } catch (error: any) {
        console.error("[Reconcile Bank]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
