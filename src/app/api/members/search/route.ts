import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const phone = searchParams.get('phone');

        if (!phone) {
            return NextResponse.json({ error: "Phone number is required." }, { status: 400 });
        }

        const member = await prisma.member.findUnique({
            where: { phone },
        });

        if (!member) {
            return NextResponse.json({ error: "Member not found." }, { status: 404 });
        }

        return NextResponse.json(member);
    } catch (error) {
        console.error("Error searching member:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
