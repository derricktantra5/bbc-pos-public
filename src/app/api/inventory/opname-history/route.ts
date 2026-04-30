export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const dateParam = searchParams.get("date"); // YYYY-MM-DD

        if (dateParam) {
            // Get all opname records for a specific date
            const start = new Date(dateParam);
            const end = new Date(dateParam);
            end.setHours(23, 59, 59, 999);

            const records = await prisma.stockOpname.findMany({
                where: { date: { gte: start, lte: end } },
                include: {
                    inventoryItem: { select: { name: true, unit: true, purchaseUnit: true, type: true } },
                    location: { select: { name: true } },
                },
                orderBy: { date: "desc" },
            });

            return NextResponse.json(records);
        }

        // Get summary: grouped by date
        const allOpnames = await prisma.stockOpname.findMany({
            include: {
                location: { select: { name: true } },
            },
            orderBy: { date: "desc" },
        });

        // Group by date
        const dateMap = new Map<string, { date: string; location: string; totalItems: number; diffItems: number }>();
        for (const op of allOpnames) {
            const dateKey = op.date.toISOString().split("T")[0];
            if (!dateMap.has(dateKey)) {
                dateMap.set(dateKey, {
                    date: dateKey,
                    location: op.location.name,
                    totalItems: 0,
                    diffItems: 0,
                });
            }
            const entry = dateMap.get(dateKey)!;
            entry.totalItems++;
            if (op.difference !== 0) entry.diffItems++;
        }

        return NextResponse.json(Array.from(dateMap.values()));
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
