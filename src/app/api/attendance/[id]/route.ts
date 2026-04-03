import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { timestamp, type, shiftType } = body;

        const updated = await prisma.attendance.update({
            where: { id: params.id },
            data: {
                ...(timestamp ? { timestamp: new Date(timestamp) } : {}),
                ...(type ? { type } : {}),
                ...(shiftType !== undefined ? { shiftType } : {}),
            },
            include: { employee: true },
        });

        return NextResponse.json(updated);
    } catch (error: any) {
        console.error("PATCH Attendance error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
    try {
        await prisma.attendance.delete({ where: { id: params.id } });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("DELETE Attendance error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
