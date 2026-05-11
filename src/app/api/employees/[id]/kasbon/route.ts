import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const kasbons = await prisma.cashAdvance.findMany({
            where: { employeeId: params.id, deletedAt: null },
            orderBy: { date: "desc" },
        });
        return NextResponse.json(kasbons);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
    try {
        const body = await req.json();
        const { totalAmount, monthlyDeduction, description, date } = body;
        if (!totalAmount) {
            return NextResponse.json({ error: "totalAmount required" }, { status: 400 });
        }
        const kasbon = await prisma.cashAdvance.create({
            data: {
                employeeId: params.id,
                amount: parseFloat(totalAmount),
                totalAmount: parseFloat(totalAmount),
                monthlyDeduction: monthlyDeduction ? parseFloat(monthlyDeduction) : null,
                paidAmount: 0,
                status: "UNPAID",
                description,
                date: date ? new Date(date) : new Date(),
            },
        });
        return NextResponse.json(kasbon, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
