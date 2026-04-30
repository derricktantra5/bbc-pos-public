import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { name, scope, type, value, isActive, targetIds } = body;

        const updatedPromo = await prisma.promo.update({
            where: { id: params.id },
            data: {
                ...(name && { name }),
                ...(scope && { scope }),
                ...(type && { type }),
                ...(value !== undefined && { value: Number(value) }),
                ...(isActive !== undefined && { isActive }),
                targetIds: targetIds !== undefined ? JSON.stringify(targetIds) : undefined,
            },
        });

        return NextResponse.json(updatedPromo);
    } catch (error) {
        console.error("Error updating promo:", error);
        return NextResponse.json({ error: "Failed to update promo" }, { status: 500 });
    }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        await prisma.promo.update({
            where: { id: params.id },
            data: { deletedAt: new Date() }
        });
        return NextResponse.json({ message: "Promo deleted successfully" });
    } catch (error) {
        console.error("Error deleting promo:", error);
        return NextResponse.json({ error: "Failed to delete promo" }, { status: 500 });
    }
}
