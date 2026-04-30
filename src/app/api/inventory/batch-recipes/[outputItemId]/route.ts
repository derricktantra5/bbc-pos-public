export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
    request: Request,
    { params }: { params: { outputItemId: string } }
) {
    try {
        const recipe = await prisma.batchRecipe.findFirst({
            where: { outputItemId: params.outputItemId },
            include: {
                items: {
                    include: { inputItem: true }
                }
            }
        });

        if (!recipe) return NextResponse.json(null);
        return NextResponse.json(recipe);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function POST(
    request: Request,
    { params }: { params: { outputItemId: string } }
) {
    try {
        const body = await request.json();
        const { baseOutputQuantity, ingredients } = body;

        const result = await prisma.$transaction(async (tx) => {
            // Remove existing batch recipe entirely
            await tx.batchRecipe.deleteMany({
                where: { outputItemId: params.outputItemId }
            });

            // Re-create it with standard relation create
            const newRecipe = await tx.batchRecipe.create({
                data: {
                    outputItemId: params.outputItemId,
                    baseOutputQuantity: Number(baseOutputQuantity),
                    items: {
                        create: ingredients.map((i: any) => ({
                            inputItemId: i.inputItemId,
                            quantityNeeded: Number(i.quantityNeeded)
                        }))
                    }
                }
            });
            return newRecipe;
        });

        return NextResponse.json(result);
    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: { outputItemId: string } }
) {
    try {
        await prisma.batchRecipe.deleteMany({
            where: { outputItemId: params.outputItemId }
        });
        return NextResponse.json({ success: true });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
