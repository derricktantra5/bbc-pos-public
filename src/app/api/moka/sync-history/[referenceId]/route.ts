export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { referenceId: string } }) {
    try {
        const ledgers = await prisma.stockLedger.findMany({
            where: { referenceId: params.referenceId, transactionType: "MOKA_SALE" },
            include: { inventoryItem: { select: { name: true, purchaseUnit: true, unit: true } } },
            orderBy: { inventoryItem: { name: "asc" } },
        });

        const result = ledgers.map(l => ({
            name: l.inventoryItem.name,
            unit: l.inventoryItem.purchaseUnit || l.inventoryItem.unit,
            quantityChange: l.quantityChange,
            balance: l.balance,
        }));

        return NextResponse.json(result);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
