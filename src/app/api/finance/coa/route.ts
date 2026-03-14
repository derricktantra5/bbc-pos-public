import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const accounts = await prisma.chartOfAccount.findMany({
            where: { isActive: true },
            orderBy: [{ ledgerGroup: 'asc' }, { code: 'asc' }]
        });
        return NextResponse.json(accounts);
    } catch (error) {
        console.error("Failed to fetch COA:", error);
        return NextResponse.json({ error: "Failed to fetch COA" }, { status: 500 });
    }
}
