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
                items: true,
            }
        });

        // Group by Payment Method
        const summary = {
            totalRevenue: 0,
            totalCups: 0,
            breakdown: {
                CASH: 0,
                EDC: 0,
                GRABFOOD: 0,
                GOFOOD: 0,
                QRIS: 0,
            }
        };

        transactions.forEach(t => {
            summary.totalRevenue += t.totalGross;
            if (t.paymentMethod in summary.breakdown) {
                summary.breakdown[t.paymentMethod as keyof typeof summary.breakdown] += t.totalGross;
            }

            // Estimate cups (this ignores pastry, but it's a good estimate for now)
            t.items.forEach((item: any) => {
                summary.totalCups += item.quantity;
            });
        });

        return NextResponse.json({
            date: filterDate.toISOString(),
            ...summary,
            transactionCount: transactions.length
        });
    } catch (error) {
        console.error("Error fetching shift report:", error);
        return NextResponse.json(
            { error: "Failed to fetch shift report" },
            { status: 500 }
        );
    }
}
