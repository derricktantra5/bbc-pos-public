import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await request.json();
        const { name, phone, cupCount } = body;

        if (!name || !phone) {
            return NextResponse.json({ error: "Name and phone are required" }, { status: 400 });
        }

        const member = await prisma.member.update({
            where: { id },
            data: { 
                name, 
                phone,
                cupCount: cupCount !== undefined ? Number(cupCount) : undefined 
            },
        });
        return NextResponse.json(member);
    } catch (error: unknown) {
        console.error("Error updating member:", error);
        if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2002') {
            return NextResponse.json({ error: "Phone number already exists" }, { status: 400 });
        }
        return NextResponse.json({ error: "Failed to update member" }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        await prisma.member.delete({ where: { id } });
        return NextResponse.json({ message: "Deleted successfully" });
    } catch (error) {
        console.error("Error deleting member:", error);
        return NextResponse.json({ error: "Failed to delete member" }, { status: 500 });
    }
}
