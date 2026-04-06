export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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
        const { employeeId, amount, description, date } = body;
        
        if (!employeeId || !amount) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const cashAdvance = await prisma.cashAdvance.create({
            data: {
                employeeId,
                amount: parseFloat(amount),
                description,
                date: date ? new Date(date) : new Date(),
                status: "UNPAID"
            }
        });

        return NextResponse.json(cashAdvance);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
