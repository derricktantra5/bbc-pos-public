import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

// GET /api/inventory/last-po-cost?itemId=xxx
// Returns the unitPrice from the most recent PO for a given inventory item
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const itemId = searchParams.get("itemId");

        if (!itemId) {
            return NextResponse.json({ error: "itemId is required" }, { status: 400 });
        }

        const lastPoItem = await prisma.purchaseOrderItem.findFirst({
            where: { inventoryItemId: itemId },
            orderBy: { purchaseOrder: { createdAt: "desc" } },
            include: { purchaseOrder: { select: { createdAt: true } } }
        });

        if (!lastPoItem) {
            return NextResponse.json({ unitPrice: null, message: "No PO found for this item" });
        }

        return NextResponse.json({
            unitPrice: lastPoItem.unitPrice,
            poDate: lastPoItem.purchaseOrder.createdAt,
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
