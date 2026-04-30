export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
    try {
        const recipes = await prisma.recipeDetail.findMany({
            where: { productId: params.id },
            include: { inventoryItem: { select: { averageCost: true } } },
        });

        const cogs = recipes.reduce((sum, r) => {
            return sum + r.quantityNeeded * (r.inventoryItem.averageCost ?? 0);
        }, 0);

        return NextResponse.json({ cogs: Math.round(cogs) });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
