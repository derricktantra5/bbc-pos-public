import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const items = await prisma.inventoryItem.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(items);
    } catch (error) {
        console.error("Error fetching inventory items:", error);
        return NextResponse.json({ error: "Failed to fetch inventory items" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { name, type, unit, averageCost, minStock } = body;

        if (!name || !type || !unit) {
            return NextResponse.json({ error: "Name, type and unit are required" }, { status: 400 });
        }

        const item = await prisma.inventoryItem.create({
            data: { 
                name, 
                type, 
                unit, 
                averageCost: Number(averageCost) || 0,
                minStock: Number(minStock) || 0 
            },
        });
        return NextResponse.json(item, { status: 201 });
    } catch (error) {
        console.error("Error creating inventory item:", error);
        return NextResponse.json({ error: "Failed to create inventory item" }, { status: 500 });
    }
}
