import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function DELETE(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        await prisma.expense.update({
            where: { id: params.id },
            data: { deletedAt: new Date() }
        });
        return NextResponse.json({ message: "Expense deleted" });
    } catch (error) {
        console.error("Failed to delete expense:", error);
        return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
    }
}
