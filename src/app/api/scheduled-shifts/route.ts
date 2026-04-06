export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const employeeId = searchParams.get("employeeId");
        const date = searchParams.get("date");
        const weekOf = searchParams.get("weekOf");

        const where: Record<string, unknown> = {};
        if (employeeId) where.employeeId = employeeId;

        if (date) {
            const d = new Date(date);
            const start = new Date(d);
            start.setHours(0, 0, 0, 0);
            const end = new Date(d);
            end.setHours(23, 59, 59, 999);
            where.scheduledDate = { gte: start, lte: end };
        } else if (weekOf) {
            const weekStart = new Date(weekOf);
            weekStart.setHours(0, 0, 0, 0);
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekEnd.getDate() + 6);
            weekEnd.setHours(23, 59, 59, 999);
            where.scheduledDate = { gte: weekStart, lte: weekEnd };
        }

        const shifts = await prisma.scheduledShift.findMany({
            where,
            include: {
                employee: { select: { id: true, name: true, position: true } },
                shiftTemplate: true,
                coveredBy: { select: { id: true, name: true } },
            },
            orderBy: { scheduledDate: "asc" },
        });
        return NextResponse.json(shifts);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { employeeId, shiftTemplateId, scheduledDate, status } = body;

        if (!employeeId || !shiftTemplateId || !scheduledDate) {
            return NextResponse.json({ error: "employeeId, shiftTemplateId, scheduledDate are required" }, { status: 400 });
        }

        const shift = await prisma.scheduledShift.create({
            data: {
                employeeId,
                shiftTemplateId,
                scheduledDate: new Date(scheduledDate),
                status: status || "SCHEDULED",
            },
            include: {
                employee: { select: { id: true, name: true, position: true } },
                shiftTemplate: true,
            },
        });
        return NextResponse.json(shift, { status: 201 });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
