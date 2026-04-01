import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
    try {
        const body = await req.json();
        const cashAdvance = await prisma.cashAdvance.update({
            where: { id: params.id },
            data: body // can submit status "PAID" or updated amount manually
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
