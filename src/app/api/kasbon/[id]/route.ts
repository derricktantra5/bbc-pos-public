import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
    try {
        const body = await req.json();
        const { monthlyDeduction, description } = body;
        const updateData: any = {};
        if (monthlyDeduction !== undefined) updateData.monthlyDeduction = monthlyDeduction ? parseFloat(monthlyDeduction) : null;
        if (description !== undefined) updateData.description = description;

        const kasbon = await prisma.cashAdvance.update({
            where: { id: params.id },
            data: updateData,
        });
        return NextResponse.json(kasbon);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
