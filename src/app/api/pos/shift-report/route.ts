import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const locationId = searchParams.get("locationId");
        const openedAtParam = searchParams.get("openedAt");

        let filterDate = new Date();
        filterDate.setHours(0, 0, 0, 0);

        if (openedAtParam) {
            filterDate = new Date(openedAtParam);
        }

        const whereClause: any = {
            createdAt: {
                gte: filterDate,
            },
        };

        if (locationId) {
            whereClause.locationId = locationId;
        }

        const transactions: any[] = await prisma.transaction.findMany({
            where: whereClause,
            include: {
                items: {
                    include: {
                        product: { select: { name: true } }
                    }
                }
            }
        });

        // Build payment breakdown (all known methods)
        const breakdown: Record<string, number> = {
            EDC_BCA: 0,
            EDC_MANDIRI: 0,
            BARISTA: 0,
            GRABFOOD: 0,
            GOFOOD: 0,
            QRIS: 0,
            // Legacy keys — kept for old records
            EDC: 0,
            CASH: 0,
        };

        let totalRevenue = 0;
        let totalItems = 0;

        // Items sold tracking: { productName: { qty, total } }
        const itemMap: Record<string, { qty: number; total: number }> = {};

        transactions.forEach(t => {
            totalRevenue += t.totalGross || 0;
            const method = t.paymentMethod as string;
            if (method in breakdown) {
                breakdown[method] += t.totalGross || 0;
            }

            t.items.forEach((item: any) => {
                totalItems += item.quantity;
                const name = item.product?.name || item.productName || "Unknown";
                if (!itemMap[name]) itemMap[name] = { qty: 0, total: 0 };
                itemMap[name].qty += item.quantity;
                itemMap[name].total += (item.unitPrice || 0) * item.quantity;
            });
        });

        // Top 10 items by quantity
        const topItems = Object.entries(itemMap)
            .map(([name, v]) => ({ name, qty: v.qty, total: v.total }))
            .sort((a, b) => b.qty - a.qty)
            .slice(0, 10);

        return NextResponse.json({
            date: filterDate.toISOString(),
            totalRevenue,
            totalItems,
            transactionCount: transactions.length,
            breakdown,
            topItems,
        });
    } catch (error) {
        console.error("Error fetching shift report:", error);
        return NextResponse.json(
            { error: "Failed to fetch shift report" },
            { status: 500 }
        );
    }
}
