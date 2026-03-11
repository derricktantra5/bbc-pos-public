import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const locationId = searchParams.get("locationId");

        // Ideally, we'd filter by employee shift ID, but for MVP we get all transactions from today.
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const whereClause: any = {
            createdAt: {
                gte: today,
            },
        };

        // Note: Currently Transaction doesn't store locationId, but we deduct stock from it.
        // If we want to strictly filter by location, we need locationId on Transaction.
        // For MVP, we'll return all today's transactions globally assuming 1 cafe front.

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
            date: today.toISOString(),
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
