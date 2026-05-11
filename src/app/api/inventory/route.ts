export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const items = await prisma.inventoryItem.findMany({
            where: { deletedAt: null },
            orderBy: { name: "asc" },
            include: {
                stocks: { include: { location: true } },
                supplier: { select: { id: true, name: true } },
            },
        });
        return NextResponse.json(items);
    } catch (error) {
        console.error("Error fetching inventory items:", error);
        return NextResponse.json({ error: "Failed to fetch items" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { name, type, unit, averageCost, fixedCogs, minStock, deliveryTarget, purchaseUnit, unitsPerPkg, caseSize } = body;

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

        // Auto-derive: only SEMI_FINISHED is produced in-house; everything else is from supplier
        const defaultSource = type === "SEMI_FINISHED" ? "INTERNAL" : "EXTERNAL";
        const resolvedDeliveryTarget = deliveryTarget === "CAFE" ? "CAFE" : "WAREHOUSE";

        const newItem = await prisma.inventoryItem.create({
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

        return NextResponse.json(newItem, { status: 201 });
    } catch (error: any) {
        console.error("Error creating inventory item:", error);
        if (error.code === 'P2002') {
            return NextResponse.json(
                { error: "Item with this name already exists" },
                { status: 400 }
            );
        }
        return NextResponse.json({ error: "Failed to create item" }, { status: 500 });
    }
}
