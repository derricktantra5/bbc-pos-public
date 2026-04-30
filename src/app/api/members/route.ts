export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { v4 as uuidv4 } from "uuid";

export async function GET() {
    try {
        const members = await prisma.member.findMany({
            orderBy: { name: "asc" },
        });
        return NextResponse.json(members);
    } catch (error) {
        console.error("Error fetching members:", error);
        return NextResponse.json({ error: "Failed to fetch members" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { name, phone } = body;

        if (!name || !phone) {
            return NextResponse.json({ error: "Name and phone are required" }, { status: 400 });
        }

        // Normalize phone: 08xxx → 628xxx
        let normalizedPhone = phone.trim();
        if (normalizedPhone.startsWith("08")) {
            normalizedPhone = "62" + normalizedPhone.slice(1);
        }

        // Auto-generate a unique QR code identifier (UUID) for the member
        const qrCode = uuidv4();

        const member = await prisma.member.create({
            data: { name, phone: normalizedPhone, qrCode },
        });
        return NextResponse.json(member, { status: 201 });
    } catch (error: unknown) {
        console.error("Error creating member:", error);
        if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2002') {
            return NextResponse.json({ error: "Phone number already exists" }, { status: 400 });
        }
        return NextResponse.json({ error: "Failed to create member" }, { status: 500 });
    }
}
