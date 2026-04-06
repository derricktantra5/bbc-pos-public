export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
    _req: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        let allowance = await prisma.employeeAllowance.findUnique({
            where: { employeeId: id },
        });

        if (!allowance) {
            // Auto-create with defaults if missing
            allowance = await prisma.employeeAllowance.create({
                data: { employeeId: id },
            });
        }

        return NextResponse.json(allowance);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function PATCH(
    req: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await req.json();
        const {
            mealPerShift,
            mealLongShiftX2,
            transportMonthly,
            revenueBonus,
            revenueBonusRate,
            punctualityBonus,
        } = body;

        // Upsert: create if not exists, update if exists
        const allowance = await prisma.employeeAllowance.upsert({
            where: { employeeId: id },
            create: {
                employeeId: id,
                ...(mealPerShift !== undefined && { mealPerShift: Number(mealPerShift) }),
                ...(mealLongShiftX2 !== undefined && { mealLongShiftX2: Boolean(mealLongShiftX2) }),
                ...(transportMonthly !== undefined && { transportMonthly: Number(transportMonthly) }),
                ...(revenueBonus !== undefined && { revenueBonus: Boolean(revenueBonus) }),
                ...(revenueBonusRate !== undefined && { revenueBonusRate: Number(revenueBonusRate) }),
                ...(punctualityBonus !== undefined && { punctualityBonus: Number(punctualityBonus) }),
            },
            update: {
                ...(mealPerShift !== undefined && { mealPerShift: Number(mealPerShift) }),
                ...(mealLongShiftX2 !== undefined && { mealLongShiftX2: Boolean(mealLongShiftX2) }),
                ...(transportMonthly !== undefined && { transportMonthly: Number(transportMonthly) }),
                ...(revenueBonus !== undefined && { revenueBonus: Boolean(revenueBonus) }),
                ...(revenueBonusRate !== undefined && { revenueBonusRate: Number(revenueBonusRate) }),
                ...(punctualityBonus !== undefined && { punctualityBonus: Number(punctualityBonus) }),
            },
        });

        return NextResponse.json(allowance);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
