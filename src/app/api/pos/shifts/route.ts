import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const limit = parseInt(searchParams.get("limit") || "50");

        const shifts = await prisma.shift.findMany({
            include: {
                location: true,
            },
            orderBy: {
                openedAt: 'desc'
            },
            take: limit
        });

        // Compute salesCount + top items per shift by querying transactions within the shift's time window
        const enriched = await Promise.all(shifts.map(async (shift) => {
            const txWhere: any = {
                locationId: shift.locationId,
                status: 'COMPLETED',
                createdAt: { gte: shift.openedAt }
            };
            if (shift.closedAt) {
                txWhere.createdAt.lte = shift.closedAt;
            }

            const [txAgg, itemsAgg] = await Promise.all([
                prisma.transaction.aggregate({
                    where: txWhere,
                    _count: { id: true },
                    _sum: { totalGross: true }
                }),
                prisma.transactionItem.groupBy({
                    by: ['productId'],
                    where: { transaction: txWhere },
                    _sum: { quantity: true },
                    orderBy: { _sum: { quantity: 'desc' } },
                    take: 10
                })
            ]);

            // Resolve product names
            const productIds = itemsAgg.map(i => i.productId);
            const products = productIds.length > 0
                ? await prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true } })
                : [];

            const topItems = itemsAgg.map(i => ({
                productId: i.productId,
                name: products.find(p => p.id === i.productId)?.name || 'Unknown',
                qty: i._sum.quantity || 0
            }));

            return {
                ...shift,
                salesCount: txAgg._count.id,
                totalSales: txAgg._sum.totalGross || 0,
                topItems,
            };
        }));

        return NextResponse.json(enriched);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
