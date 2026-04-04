import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';
import { startOfMonth, endOfMonth, startOfDay, endOfDay } from "date-fns";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const monthParam = searchParams.get("month"); // Format: YYYY-MM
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

        // Adjust for Jakarta timezone (UTC+7): shift query window by -7 hours
        // so that "April 3" means 2026-04-02T17:00:00Z to 2026-04-03T16:59:59Z
        const jakartaOffset = 7 * 60 * 60 * 1000;
        const dateFilter = {
            gte: new Date(startOfDay(startDate).getTime() - jakartaOffset),
            lte: new Date(endOfDay(endDate).getTime() - jakartaOffset),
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

        // 1. Overview Metrics
        const totalRevenue = transactions.reduce((sum, t) => sum + t.totalGross, 0);
        const totalTransactions = transactions.length;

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
                totalRevenue,
                totalCollected: totalRevenue, // alias used by the UI
                totalTransactions,
                totalCups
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
