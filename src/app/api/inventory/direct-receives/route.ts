export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/inventory/direct-receives
 *
 * List direct-receive POs (source="direct_receive") for review.
 * Includes items, supplier, location, totalAmount, date.
 */

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const limit = Math.min(200, Math.max(10, Number(searchParams.get("limit") || 50)));

        const pos = await prisma.purchaseOrder.findMany({
            where: {
                source: "direct_receive",
                deletedAt: null,
            },
            orderBy: { date: "desc" },
            take: limit,
            include: {
                supplier: { select: { id: true, name: true } },
                location: { select: { id: true, name: true, type: true } },
                items: {
                    include: {
                        inventoryItem: {
                            select: { id: true, name: true, unit: true, purchaseUnit: true },
                        },
                    },
                },
                receipts: { select: { id: true, paymentStatus: true, invoiceNumber: true } },
            },
        });

        return NextResponse.json(pos);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
