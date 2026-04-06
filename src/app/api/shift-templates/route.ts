export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const positionType = searchParams.get("positionType");
        const dayType = searchParams.get("dayType");

        const where: Record<string, unknown> = {};
        if (positionType) where.positionType = positionType;
        if (dayType) where.dayType = dayType;

        const templates = await prisma.shiftTemplate.findMany({
            where,
            orderBy: { createdAt: "asc" },
        });
        return NextResponse.json(templates);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { name, positionType, dayType, startTime, endTime, isLongShift, lateToleranceMinutes, wageMultiplier } = body;

        if (!name?.trim() || !startTime || !endTime) {
            return NextResponse.json({ error: "name, startTime, endTime are required" }, { status: 400 });
        }

        const template = await prisma.shiftTemplate.create({
            data: {
                name: name.trim(),
                positionType: positionType || "ALL",
                dayType: dayType || "ALL",
                startTime,
                endTime,
                isLongShift: Boolean(isLongShift),
                lateToleranceMinutes: Number(lateToleranceMinutes) || 0,
                wageMultiplier: wageMultiplier !== undefined ? Number(wageMultiplier) : 1.0,
            },
        });
        return NextResponse.json(template, { status: 201 });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
