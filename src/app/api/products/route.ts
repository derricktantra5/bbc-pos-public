export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const products = await prisma.product.findMany({
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            include: { 
                category: true,
                variants: {
                    where: { isActive: true }
                },
                productModifiers: {
                    orderBy: { sortOrder: "asc" },
                    select: { modifierId: true }
                }
            },
        });

        // Serialize productModifiers → modifierIds JSON array (keeps modal working as-is)
        const serialized = products.map((p) => ({
            ...p,
            modifierIds: p.productModifiers.length > 0
                ? JSON.stringify(p.productModifiers.map((pm) => pm.modifierId))
                : p.modifierIds ?? null,
            productModifiers: undefined, // strip from response
        }));

        return NextResponse.json(serialized);
    } catch (error) {
        console.error("Error fetching products:", error);
        return NextResponse.json(
            { error: "Failed to fetch products" },
            { status: 500 }
        );
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { name, categoryId, basePrice, gojekPrice, grabPrice, imageUrl, hasModifiers, modifierIds, variants } = body;

        if (!name || basePrice === undefined) {
            return NextResponse.json(
                { error: "Name and basePrice are required" },
                { status: 400 }
            );
        }

        const newProduct = await prisma.product.create({
            data: {
                name,
                categoryId: categoryId || null,
                basePrice: Number(basePrice),
                gojekPrice: Number(gojekPrice) || 0,
                grabPrice: Number(grabPrice) || 0,
                imageUrl: imageUrl || null,
                hasModifiers: Boolean(hasModifiers),
                modifierIds: modifierIds ? JSON.stringify(modifierIds) : null,
                ...(variants && variants.length > 0 && {
                    variants: {
                        create: variants.map((v: any) => ({
                            name: v.name,
                            sku: v.sku || null,
                            price: Number(v.price),
                        }))
                    }
                })
            },
            include: {
                variants: true
            }
        });

        return NextResponse.json(newProduct, { status: 201 });
    } catch (error) {
        console.error("Error creating product:", error);
        return NextResponse.json(
            { error: "Failed to create product" },
            { status: 500 }
        );
    }
}
