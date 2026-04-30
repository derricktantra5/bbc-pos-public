import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const { searchParams } = new URL(request.url);
        const limit = parseInt(searchParams.get("limit") || "10");

        const transactions = await prisma.transaction.findMany({
            where: { memberId: id },
            orderBy: { date: "desc" },
            take: limit,
            include: {
                items: {
                    include: {
                        product: { select: { name: true } }
                    }
                }
            }
        });

        const history = transactions.map(t => ({
            id: t.id,
            invoiceNumber: t.id.slice(-8).toUpperCase(),
            createdAt: t.date,
            totalGross: t.totalGross,
            paymentMethod: t.paymentMethod,
            itemCount: t.items.reduce((sum: number, i: any) => sum + i.quantity, 0),
            items: t.items.map((i: any) => ({
                name: i.product?.name || "Unknown",
                qty: i.quantity,
                price: i.priceAtSale,
            })),
        }));

        return NextResponse.json(history);
    } catch (error: any) {
        console.error("Error fetching member history:", error);
        return NextResponse.json({ error: "Failed to fetch history" }, { status: 500 });
    }
}
