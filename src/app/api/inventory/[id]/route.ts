import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await request.json();
        const { name, type, unit, averageCost, minStock } = body;

        if (!name || !type || !unit) {
            return NextResponse.json({ error: "Name, type and unit are required" }, { status: 400 });
        }

        const item = await prisma.inventoryItem.update({
            where: { id },
            data: { 
                name, 
                type, 
                unit, 
                averageCost: Number(averageCost) || 0,
                minStock: Number(minStock) || 0 
            },
        });
        return NextResponse.json(item);
    } catch (error) {
        console.error("Error updating inventory item:", error);
        return NextResponse.json({ error: "Failed to update inventory item" }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        await prisma.inventoryItem.delete({ where: { id } });
        return NextResponse.json({ message: "Deleted successfully" });
    } catch (error) {
        console.error("Error deleting inventory item:", error);
        return NextResponse.json({ error: "Failed to delete inventory item" }, { status: 500 });
    }
}
