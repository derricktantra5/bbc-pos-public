import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { timestamp, type, shiftType, shiftTemplateId, isLate, lateMinutes, latePenalty, hoursWorked, customStartTime, customEndTime } = body;

        // Build update data — only include fields that were sent
        const updateData: Record<string, any> = {};
        if (timestamp) updateData.timestamp = new Date(timestamp);
        if (type) updateData.type = type;
        if (shiftType !== undefined) updateData.shiftType = shiftType;
        if (shiftTemplateId !== undefined) updateData.shiftTemplateId = shiftTemplateId || null;
        if (isLate !== undefined) updateData.isLate = Boolean(isLate);
        if (lateMinutes !== undefined) updateData.lateMinutes = Number(lateMinutes);
        if (latePenalty !== undefined) updateData.latePenalty = Number(latePenalty);
        if (hoursWorked !== undefined) updateData.hoursWorked = hoursWorked === null ? null : Number(hoursWorked);
        if (customStartTime !== undefined) updateData.customStartTime = customStartTime || null;
        if (customEndTime !== undefined) updateData.customEndTime = customEndTime || null;

        const updated = await prisma.attendance.update({
            where: { id: params.id },
            data: updateData,
            include: { employee: true, shiftTemplate: true },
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
