export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const batchRecipes = await prisma.batchRecipe.findMany({
            include: {
                outputItem: true,
                items: {
                    include: { inputItem: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        // Format for summary table
        const summary = batchRecipes.map(r => ({
            id: r.id,
            outputItemId: r.outputItemId,
            outputItemName: r.outputItem.name,
            outputItemUnit: r.outputItem.unit,
            baseOutputQuantity: r.baseOutputQuantity,
            ingredientCount: r.items.length,
            ingredients: r.items.map(i => ({
                id: i.id, // add item id for react keys if needed
                name: i.inputItem.name,
                quantity: i.quantityNeeded,
                unit: i.inputItem.unit
            }))
        }));

        return NextResponse.json(summary);
    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
