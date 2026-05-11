import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(request: Request, { params }: { params: { id: string } }) {
    try {
        const { id } = params;
        const body = await request.json();
        const { name, type, unit, averageCost, minStock, deliveryTarget, purchaseUnit, unitsPerPkg, caseSize } = body;

        if (!name || !type || !unit) {
            return NextResponse.json(
                { error: "Name, type, and unit are required" },
                { status: 400 }
            );
        }

        const VALID_TYPES = ["INGREDIENT", "SEMI_FINISHED", "SUPPLY", "PASTRY"];
        if (!VALID_TYPES.includes(type)) {
            return NextResponse.json(
                { error: `Invalid type. Must be one of: ${VALID_TYPES.join(", ")}` },
                { status: 400 }
            );
        }

        // Auto-derive: only SEMI_FINISHED is in-house; everything else is from supplier
        const defaultSource = type === "SEMI_FINISHED" ? "INTERNAL" : "EXTERNAL";
        const resolvedDeliveryTarget = deliveryTarget === "CAFE" ? "CAFE" : "WAREHOUSE";

        const updatedItem = await prisma.inventoryItem.update({
            where: { id },
            data: {
                name,
                type,
                unit,
                purchaseUnit: purchaseUnit || null,
                averageCost: Number(averageCost) || 0,
                fixedCogs: 0,
                minStock: Number(minStock) || 0,
                defaultSource,
                deliveryTarget: resolvedDeliveryTarget,
                unitsPerPkg: purchaseUnit ? (Number(unitsPerPkg) || 1) : 1,
                caseSize: Math.max(1, Number(caseSize) || 1),
            }
        });

        return NextResponse.json(updatedItem);
    } catch (error) {
        console.error("Error updating inventory item:", error);
        return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
    }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        const { id } = params;
        await prisma.inventoryItem.update({
            where: { id },
            data: { deletedAt: new Date() }
        });
        return NextResponse.json({ message: "Item deleted successfully" });
    } catch (error) {
        console.error("Error deleting inventory item:", error);
        return NextResponse.json({ error: "Failed to delete item" }, { status: 500 });
    }
}
