import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const cashAdvances = await prisma.cashAdvance.findMany({
            where: { deletedAt: null },
            include: { employee: true },
            orderBy: { date: 'desc' }
        });
        return NextResponse.json(cashAdvances);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { employeeId, totalAmount, monthlyDeduction, description, date } = body;
        
        if (!employeeId || !totalAmount) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const cashAdvance = await prisma.cashAdvance.create({
            data: {
                employeeId,
                amount: parseFloat(totalAmount),
                totalAmount: parseFloat(totalAmount),
                monthlyDeduction: monthlyDeduction ? parseFloat(monthlyDeduction) : null,
                description,
                date: date ? new Date(date) : new Date(),
                status: "UNPAID",
                paidAmount: 0,
            }
        });

        return NextResponse.json(cashAdvance);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
