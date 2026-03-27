import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const query = searchParams.get('phone') || searchParams.get('q') || '';

        if (!query) {
            return NextResponse.json({ error: "Search query is required." }, { status: 400 });
        }

        // Support partial phone number OR partial name search
        const members = await prisma.member.findMany({
            where: {
                OR: [
                    { phone: { contains: query } },
                    { name: { contains: query } }
                ]
            },
            take: 10
        });

        if (members.length === 0) {
            return NextResponse.json({ error: "Member not found." }, { status: 404 });
        }

        // If exact phone match exists, return that single member
        const exactMatch = members.find(m => m.phone === query);
        if (exactMatch) {
            return NextResponse.json(exactMatch);
        }

        // Otherwise return list of matches
        return NextResponse.json(members);
    } catch (error) {
        console.error("Error searching member:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
