import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const transfers = await prisma.stockTransfer.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        fromLocation: true,
        toLocation: true,
        items: {
          include: {
            inventoryItem: true,
          }
        }
      }
    });
    return NextResponse.json(transfers);
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fromLocationId, toLocationId, items } = body;

    if (!fromLocationId || !toLocationId || !items || items.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const transfer = await prisma.stockTransfer.create({
      data: {
        fromLocationId,
        toLocationId,
        status: "PENDING",
        items: {
          create: items.map((item: any) => ({
            inventoryItemId: item.inventoryItemId,
            quantity: item.quantity,
          })),
        },
      },
      include: {
        items: true,
      }
    });

    return NextResponse.json(transfer, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
