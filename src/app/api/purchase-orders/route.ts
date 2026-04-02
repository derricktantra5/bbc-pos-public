import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: {
        location: true,
        supplier: true,
        items: {
          include: {
            inventoryItem: true,
          },
        },
      },
    });
    return NextResponse.json(purchaseOrders);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("GET Purchase Orders Error:", error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { locationId, supplierId, items, source } = body;

    // Server-side validation
    if (!supplierId) return NextResponse.json({ error: "supplierId wajib diisi" }, { status: 400 });
    if (!locationId) return NextResponse.json({ error: "locationId wajib diisi" }, { status: 400 });
    if (!Array.isArray(items) || items.length === 0) return NextResponse.json({ error: "Minimal satu item" }, { status: 400 });
    if (items.some((i: any) => !i.inventoryItemId || i.quantity <= 0)) {
      return NextResponse.json({ error: "Setiap item harus punya inventoryItemId dan quantity > 0" }, { status: 400 });
    }

    // Calculate total amount
    const totalAmount = items.reduce((sum: number, item: { quantity: number; unitPrice: number }) => sum + item.quantity * item.unitPrice, 0);

    const po = await prisma.purchaseOrder.create({
      data: {
        locationId,
        supplierId,
        status: "PENDING",
        totalAmount,
        ...(source ? { source: String(source) } : {}),
        items: {
          create: items.map((item: { inventoryItemId: string; quantity: number; unitPrice: number }) => ({
            inventoryItemId: item.inventoryItemId,
            quantityOrdered: item.quantity,
            quantityReceived: 0,
            unitPrice: item.unitPrice,
            subtotal: item.quantity * item.unitPrice,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    return NextResponse.json(po, { status: 201 });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("POST Purchase Order Error:", error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
