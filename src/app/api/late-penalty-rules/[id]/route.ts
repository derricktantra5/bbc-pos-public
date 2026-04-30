import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
    req: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await req.json();
        const { minMinutes, maxMinutes, penaltyAmount } = body;

        const rule = await prisma.latePenaltyRule.update({
            where: { id },
            data: {
                ...(minMinutes !== undefined && { minMinutes: Number(minMinutes) }),
                ...(maxMinutes !== undefined && { maxMinutes: maxMinutes === null ? null : Number(maxMinutes) }),
                ...(penaltyAmount !== undefined && { penaltyAmount: Number(penaltyAmount) }),
            },
        });
        return NextResponse.json(rule);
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
        await prisma.latePenaltyRule.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
