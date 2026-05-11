import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
    try {
        const body = await req.json();
        const { monthlyDeduction, description, status } = body;
        const updateData: any = {};
        if (monthlyDeduction !== undefined) updateData.monthlyDeduction = monthlyDeduction ? parseFloat(monthlyDeduction) : null;
        if (description !== undefined) updateData.description = description;
        if (status !== undefined) updateData.status = status;

        const cashAdvance = await prisma.cashAdvance.update({
            where: { id: params.id },
            data: updateData
        });
        return NextResponse.json(cashAdvance);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
    try {
        await prisma.cashAdvance.update({ where: { id: params.id }, data: { deletedAt: new Date() } });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
