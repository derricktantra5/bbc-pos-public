import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const query = searchParams.get('phone') || searchParams.get('q') || '';

        const members = await prisma.member.findMany({
            where: query ? {
                OR: [
                    { phone: { contains: query } },
                    { name: { contains: query } }
                ]
            } : undefined,
            orderBy: { cupCount: 'desc' },
            take: 7,
        });

        return NextResponse.json(members);
    } catch (error) {
        console.error("Error searching member:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
