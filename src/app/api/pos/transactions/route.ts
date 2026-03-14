import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const transactions = await prisma.transaction.findMany({
            where: {
                createdAt: { gte: today }
            },
            include: {
                items: {
                    include: { product: true }
                },
                member: true
            },
            orderBy: { createdAt: 'desc' }
        });

        return NextResponse.json(transactions);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
