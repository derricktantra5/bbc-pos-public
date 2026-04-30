export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const shiftTypes = await prisma.shiftType.findMany({
            orderBy: { createdAt: "asc" },
        });
        return NextResponse.json(shiftTypes);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const { name } = await req.json();
        if (!name?.trim()) return NextResponse.json({ error: "Name is required" }, { status: 400 });

        const shiftType = await prisma.shiftType.create({
            data: { name: name.trim() },
        });
        return NextResponse.json(shiftType, { status: 201 });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
