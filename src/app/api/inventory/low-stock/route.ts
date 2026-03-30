export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const locationId = searchParams.get("locationId");
        
        if (!locationId) {
            return NextResponse.json({ error: "locationId is required" }, { status: 400 });
        }

        const stocks = await prisma.stock.findMany({
            where: {
                locationId,
            },
            include: {
                inventoryItem: true
            }
        });

        // Items under buffer — exclude SEMI_FINISHED (they are produced, not transferred)
        const lowStocks = stocks.filter(s =>
            s.quantity < (s.bufferLimit > 0 ? s.bufferLimit : s.inventoryItem.minStock)
            && s.inventoryItem.type !== "SEMI_FINISHED"
        );

        const recommendations = lowStocks.map(s => {
            const targetLimit = s.bufferLimit > 0 ? s.bufferLimit : s.inventoryItem.minStock;
            return {
                inventoryItemId: s.inventoryItemId,
                name: s.inventoryItem.name,
                unit: s.inventoryItem.unit,
                currentQuantity: s.quantity,
                bufferLimit: targetLimit,
                recommendedTransfer: targetLimit - s.quantity > 0 ? targetLimit - s.quantity : 1,
            };
        });

        return NextResponse.json(recommendations);
    } catch (error) {
        console.error("Error fetching low stocks:", error);
        return NextResponse.json({ error: "Failed to fetch low stocks" }, { status: 500 });
    }
}