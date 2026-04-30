import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
    req: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await req.json();
        const { name, positionType, dayType, startTime, endTime, isLongShift, lateToleranceMinutes, isActive, wageMultiplier } = body;

        const template = await prisma.shiftTemplate.update({
            where: { id },
            data: {
                ...(name !== undefined && { name: name.trim() }),
                ...(positionType !== undefined && { positionType }),
                ...(dayType !== undefined && { dayType }),
                ...(startTime !== undefined && { startTime }),
                ...(endTime !== undefined && { endTime }),
                ...(isLongShift !== undefined && { isLongShift: Boolean(isLongShift) }),
                ...(lateToleranceMinutes !== undefined && { lateToleranceMinutes: Number(lateToleranceMinutes) }),
                ...(isActive !== undefined && { isActive: Boolean(isActive) }),
                ...(wageMultiplier !== undefined && { wageMultiplier: Number(wageMultiplier) }),
            },
        });
        return NextResponse.json(template);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function DELETE(
    _req: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        // Soft-delete: set isActive = false
        const template = await prisma.shiftTemplate.update({
            where: { id },
            data: { isActive: false },
        });
        return NextResponse.json(template);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
