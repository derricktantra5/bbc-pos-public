import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const monthParam = searchParams.get("month"); // Format: YYYY-MM
        const fromParam = searchParams.get("from");
        const toParam = searchParams.get("to");

        // Jakarta = UTC+7. All dates are interpreted as Jakarta local dates.
        // "2026-04-03" means 2026-04-02T17:00:00Z to 2026-04-03T16:59:59Z in UTC.
        const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

        let startDate: Date;
        let endDate: Date;

        if (fromParam && toParam) {
            // Parse as YYYY-MM-DD (local Jakarta date)
            const [sy, sm, sd] = fromParam.split("-").map(Number);
            const [ey, em, ed] = toParam.split("-").map(Number);
            startDate = new Date(Date.UTC(sy, sm - 1, sd) - JAKARTA_OFFSET_MS); // start of day Jakarta in UTC
            endDate = new Date(Date.UTC(ey, em - 1, ed, 23, 59, 59, 999) - JAKARTA_OFFSET_MS); // end of day Jakarta in UTC
        } else if (monthParam) {
            const [year, month] = monthParam.split("-").map(Number);
            startDate = new Date(Date.UTC(year, month - 1, 1) - JAKARTA_OFFSET_MS);
            const lastDay = new Date(year, month, 0).getDate();
            endDate = new Date(Date.UTC(year, month - 1, lastDay, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
        } else {
            // Default: current month in Jakarta
            const now = new Date(Date.now() + JAKARTA_OFFSET_MS);
            const y = now.getUTCFullYear();
            const m = now.getUTCMonth();
            startDate = new Date(Date.UTC(y, m, 1) - JAKARTA_OFFSET_MS);
            const lastDay = new Date(y, m + 1, 0).getDate();
            endDate = new Date(Date.UTC(y, m, lastDay, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
        }

        const dateFilter = {
            gte: startDate,
            lte: endDate,
        };

        // Fetch all non-voided transactions and their items for the period
        const transactions = await prisma.transaction.findMany({
            where: {
                createdAt: dateFilter,
                status: { not: "VOIDED" }
            },
            include: {
                items: {
                    include: { product: { include: { category: true } } }
                }
            }
        });

        // 1. Overview Metrics — include Moka sync revenue (REV-01 credits) on top of POS transactions
        const transactionsGross = transactions.reduce((sum, t) => sum + t.totalGross, 0);
        const transactionsDiscount = transactions.reduce((sum, t) => sum + (t.discountAmount || 0), 0);
        const totalTransactions = transactions.length;

        // Moka sync entries: revenue not in `transactions` table — read from journal lines REV-01 credits
        const mokaRevLines = await prisma.journalLine.findMany({
            where: {
                journalEntry: {
                    date: dateFilter,
                    referenceId: { startsWith: "moka-sync-" },
                },
                coa: { code: "REV-01" },
                credit: { gt: 0 },
            },
        });
        const mokaRevenue = mokaRevLines.reduce((sum, l) => sum + l.credit, 0);
        const mokaSyncRefIds = Array.from(new Set(mokaRevLines.map(l => l.id))); // unique sync runs

        const totalGross = transactionsGross + mokaRevenue;
        const totalDiscount = transactionsDiscount; // Moka discount handled internally before posting
        const netSales = totalGross - totalDiscount;

        // Items Breakdown
        const productSales: Record<string, { id: string, name: string, quantity: number, revenue: number, category: string }> = {};
        const categorySales: Record<string, { quantity: number, revenue: number }> = {};
        const paymentMethods: Record<string, { count: number, revenue: number }> = {};
        let totalCups = 0; // Coffee & Non-Coffee

        transactions.forEach(t => {
            // Group by Payment Method
            if (!paymentMethods[t.paymentMethod]) {
                paymentMethods[t.paymentMethod] = { count: 0, revenue: 0 };
            }
            paymentMethods[t.paymentMethod].count += 1;
            paymentMethods[t.paymentMethod].revenue += t.totalGross;

            // Group by Items
            t.items.forEach(item => {
                const prod = item.product;
                const categoryName = prod.category?.name || 'Uncategorized';

                // Track Products
                if (!productSales[prod.id]) {
                    productSales[prod.id] = { id: prod.id, name: prod.name, quantity: 0, revenue: 0, category: categoryName };
                }
                productSales[prod.id].quantity += item.quantity;
                // Note: priceAtSale is the exact price sold (base or grab markup)
                productSales[prod.id].revenue += (item.priceAtSale * item.quantity);

                // Track Categories
                if (!categorySales[categoryName]) {
                    categorySales[categoryName] = { quantity: 0, revenue: 0 };
                }
                categorySales[categoryName].quantity += item.quantity;
                categorySales[categoryName].revenue += (item.priceAtSale * item.quantity);

                // Track Cups
                if (categoryName === "Coffee" || categoryName === "Non-Coffee") {
                    totalCups += item.quantity;
                }
            });
        });

        // Convert Objects to sorted Arrays for the UI
        const topProducts = Object.values(productSales).sort((a, b) => b.quantity - a.quantity);
        const categoryList = Object.entries(categorySales).map(([name, data]) => ({ name, ...data })).sort((a, b) => b.revenue - a.revenue);
        const paymentList = Object.entries(paymentMethods).map(([method, data]) => ({ method, ...data })).sort((a, b) => b.revenue - a.revenue);

        return NextResponse.json({
            period: {
                start: startDate.toISOString(),
                end: endDate.toISOString()
            },
            overview: {
                totalGross,
                netSales,
                totalDiscount,
                totalTransactions,
                totalCups,
                avgPerTransaction: totalTransactions > 0 ? Math.round(netSales / totalTransactions) : 0,
                mokaRevenue,
                posRevenue: transactionsGross - transactionsDiscount,
            },
            topProducts,
            categorySummary: categoryList,
            paymentSummary: paymentList
        });

    } catch (error) {
        console.error("Failed to generate Sales Report:", error);
        return NextResponse.json(
            { error: "Failed to generate Sales Report" },
            { status: 500 }
        );
    }
}
