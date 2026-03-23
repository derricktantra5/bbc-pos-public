import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const limit = parseInt(searchParams.get("limit") || "50");

        const shifts = await prisma.shift.findMany({
            include: {
                location: true,
            },
            orderBy: {
                openedAt: 'desc'
            },
            take: limit
        });

        return NextResponse.json(shifts);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
