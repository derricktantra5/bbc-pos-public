import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const asOfParam = searchParams.get("date"); // Format: YYYY-MM-DD
        const asOfDate = asOfParam ? new Date(asOfParam) : new Date();

        const lines = await prisma.journalLine.findMany({
            where: {
                journalEntry: { date: { lte: asOfDate } }
            },
            include: { coa: true }
        });

        // Current calculation expects perfect double entry. Net Income will be generated implicitly if retained earnings isn't recorded periodically.
        let assets = 0;
        let cash = 0;
        let inventory = 0;
        let otherAssets = 0;

        let liabilities = 0;
        let taxPayable = 0;
        let otherLiabilities = 0;

        let equityOwner = 0;
        
        let retainedEarnings = 0; // Derived from Net Income (Revenue - Expenses)

        // T-Account style aggregation
        for (const line of lines) {
            const group = line.coa.ledgerGroup;
            const isDebitNormal = ["ASSET", "CASH", "COGS", "OPERATIONAL", "MARKETING", "HR", "REVENUE_CONTRA"].includes(group);
            
            const netAmount = isDebitNormal 
                ? (line.debit - line.credit) 
                : (line.credit - line.debit);

            if (group === "CASH") cash += netAmount;
            else if (group === "ASSET") {
                // Inventory codes: legacy INV-01, plus AS-07 (Cafe) and AS-08 (Gudang) from reset 2026-05-07
                if (["INV-01", "AS-07", "AS-08"].includes(line.coa.code)) inventory += netAmount;
                else otherAssets += netAmount;
            }
            else if (group === "LIABILITY") {
                if (line.coa.code === "TAX-01") taxPayable += netAmount;
                else otherLiabilities += netAmount;
            }
            else if (group === "EQUITY") {
                equityOwner += netAmount;
            }
            // For Income Statement accounts, they flow directly into Retained Earnings for a continuous Balance Sheet
            else if (group === "REVENUE") retainedEarnings += netAmount; // Credit normal
            else if (group === "REVENUE_CONTRA") retainedEarnings -= netAmount; // Debit normal
            else if (group === "COGS") retainedEarnings -= netAmount; // Debit normal
            else if (group === "OPERATIONAL" || group === "MARKETING" || group === "HR") retainedEarnings -= netAmount; // Debit normal
        }

        assets = cash + inventory + otherAssets;
        liabilities = taxPayable + otherLiabilities;
        const totalEquity = equityOwner + retainedEarnings;

        return NextResponse.json({
            asOfDate: asOfDate.toISOString(),
            assets: {
                cash,
                inventory,
                otherAssets,
                total: assets
            },
            liabilities: {
                taxPayable,
                otherLiabilities,
                total: liabilities
            },
            equity: {
                ownerEquity: equityOwner,
                retainedEarnings: retainedEarnings,
                total: totalEquity
            },
            totalAssets: assets,
            totalLiabilitiesAndEquity: liabilities + totalEquity,
            isBalanced: Math.abs(assets - (liabilities + totalEquity)) < 0.01 // Floating point tolerance
        });

    } catch (error) {
        console.error("Failed to generate Ledger Balance Sheet:", error);
        return NextResponse.json(
            { error: "Failed to generate Balance Sheet" },
            { status: 500 }
        );
    }
}
