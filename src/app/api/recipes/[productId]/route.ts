export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
    request: Request,
    { params }: { params: { productId: string } }
) {
    try {
        const { productId } = params;
        const { searchParams } = new URL(request.url);
        const variantId = searchParams.get('variantId');

        const recipe = await prisma.recipeDetail.findMany({
            where: { 
                productId,
                variantId: variantId || null
            },
            include: { inventoryItem: true },
        });
        return NextResponse.json(recipe);
    } catch (error) {
        console.error("Error fetching recipe:", error);
        return NextResponse.json({ error: "Failed to fetch recipe" }, { status: 500 });
    }
}

export async function POST(
    request: Request,
    { params }: { params: { productId: string } }
) {
    try {
        const { productId } = params;
        const body = await request.json();
        const { ingredients, variantId } = body as {
            variantId?: string | null;
            ingredients: { inventoryItemId: string; quantityNeeded: number }[];
        };

        // Fully replace the recipe: delete all existing lines, then insert new ones
        await prisma.$transaction([
            prisma.recipeDetail.deleteMany({ 
                where: { 
                    productId,
                    variantId: variantId || null 
                } 
            }),
            prisma.recipeDetail.createMany({
                data: ingredients.map((ing) => ({
                    productId,
                    variantId: variantId || null,
                    inventoryItemId: ing.inventoryItemId,
                    quantityNeeded: Number(ing.quantityNeeded),
                })),
            }),
        ]);

        const saved = await prisma.recipeDetail.findMany({
            where: { 
                productId,
                variantId: variantId || null 
            },
            include: { inventoryItem: true },
        });
        return NextResponse.json(saved);
    } catch (error) {
        console.error("Error saving recipe:", error);
        return NextResponse.json({ error: "Failed to save recipe" }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: { productId: string } }
) {
    try {
        const { productId } = params;
        const { searchParams } = new URL(request.url);
        const variantId = searchParams.get('variantId');

        await prisma.recipeDetail.deleteMany({
            where: {
                productId,
                variantId: variantId || null
            }
        });

        return NextResponse.json({ message: "Recipe deleted successfully" });
    } catch (error) {
        console.error("Error deleting recipe:", error);
        return NextResponse.json({ error: "Failed to delete recipe" }, { status: 500 });
    }
}
