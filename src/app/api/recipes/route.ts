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
                result.push({
                    productId: product.id,
                    productName: product.name,
                    categoryName: product.category?.name || "Uncategorized",
                    variantId: null,
                    variantName: "Base Recipe",
                    ingredientCount: baseRecipe.length,
                    ingredients: baseRecipe.map((rd: any) => ({
                        name: rd.inventoryItem.name,
                        quantity: rd.quantityNeeded,
                        unit: rd.inventoryItem.unit
                    }))
                });
            }

            // Check variant recipes
            for (const variant of product.variants) {
                const variantRecipe = product.recipes.filter((rd: any) => rd.variantId === variant.id);
                if (variantRecipe.length > 0) {
                    result.push({
                        productId: product.id,
                        productName: product.name,
                        categoryName: product.category?.name || "Uncategorized",
                        variantId: variant.id,
                        variantName: variant.name,
                        ingredientCount: variantRecipe.length,
                        ingredients: variantRecipe.map((rd: any) => ({
                            name: rd.inventoryItem.name,
                            quantity: rd.quantityNeeded,
                            unit: rd.inventoryItem.unit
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
