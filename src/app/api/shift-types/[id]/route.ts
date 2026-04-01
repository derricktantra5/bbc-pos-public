import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
    try {
        const { name, isActive } = await req.json();
        const data: Record<string, unknown> = {};
        if (name !== undefined) data.name = name.trim();
        if (isActive !== undefined) data.isActive = Boolean(isActive);

        const shiftType = await prisma.shiftType.update({
            where: { id: params.id },
            data,
        });
        return NextResponse.json(shiftType);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
    try {
        await prisma.shiftType.delete({ where: { id: params.id } });
        return NextResponse.json({ success: true });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
