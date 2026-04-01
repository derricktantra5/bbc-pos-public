import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
    req: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await req.json();
        const { status, coveredById, shiftTemplateId } = body;

        const shift = await prisma.scheduledShift.update({
            where: { id },
            data: {
                ...(status !== undefined && { status }),
                ...(coveredById !== undefined && { coveredById }),
                ...(shiftTemplateId !== undefined && { shiftTemplateId }),
            },
            include: {
                employee: { select: { id: true, name: true } },
                shiftTemplate: true,
                coveredBy: { select: { id: true, name: true } },
            },
        });
        return NextResponse.json(shift);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
