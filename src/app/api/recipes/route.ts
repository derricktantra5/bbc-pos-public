export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        // Find all products that have at least one recipe detail
        const productsWithRecipes = await prisma.product.findMany({
            where: {
                recipes: {
                    some: {}
                }
            },
            include: {
                category: true,
                variants: true,
                recipes: {
                    include: {
                        inventoryItem: true
                    }
                }
            },
            orderBy: {
                name: 'asc'
            }
        });

        // Group by product and variant
        const result = [];
        
        for (const product of productsWithRecipes) {
            // Check base recipe (variantId is null)
            const baseRecipe = product.recipes.filter((rd: any) => rd.variantId === null);
            if (baseRecipe.length > 0) {
                const cogs = baseRecipe.reduce((sum: number, rd: any) => {
                    const avgCost = rd.inventoryItem.averageCost || 0;
                    return sum + rd.quantityNeeded * avgCost;
                }, 0);
                result.push({
                    productId: product.id,
                    productName: product.name,
                    categoryName: product.category?.name || "Uncategorized",
                    variantId: null,
                    variantName: "Base Recipe",
                    ingredientCount: baseRecipe.length,
                    cogs: Math.round(cogs),
                    ingredients: baseRecipe.map((rd: any) => ({
                        name: rd.inventoryItem.name,
                        quantity: rd.quantityNeeded,
                        unit: rd.inventoryItem.unit,
                        cost: Math.round(rd.quantityNeeded * (rd.inventoryItem.averageCost || 0)),
                    }))
                });
            }

            // Check variant recipes
            for (const variant of product.variants) {
                const variantRecipe = product.recipes.filter((rd: any) => rd.variantId === variant.id);
                if (variantRecipe.length > 0) {
                    const vCogs = variantRecipe.reduce((sum: number, rd: any) => sum + rd.quantityNeeded * (rd.inventoryItem.averageCost || 0), 0);
                    result.push({
                        productId: product.id,
                        productName: product.name,
                        categoryName: product.category?.name || "Uncategorized",
                        variantId: variant.id,
                        variantName: variant.name,
                        ingredientCount: variantRecipe.length,
                        cogs: Math.round(vCogs),
                        ingredients: variantRecipe.map((rd: any) => ({
                            name: rd.inventoryItem.name,
                            quantity: rd.quantityNeeded,
                            unit: rd.inventoryItem.unit,
                            cost: Math.round(rd.quantityNeeded * (rd.inventoryItem.averageCost || 0)),
                        }))
                    });
                }
            }
        }

        return NextResponse.json(result);
    } catch (error) {
        console.error("Error fetching all recipes:", error);
        return NextResponse.json({ error: "Failed to fetch recipes" }, { status: 500 });
    }
}
