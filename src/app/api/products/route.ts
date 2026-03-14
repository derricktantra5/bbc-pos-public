import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const products = await prisma.product.findMany({
            orderBy: { createdAt: "desc" },
            include: { category: true },
        });
        return NextResponse.json(products);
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
        const { name, categoryId, basePrice, gojekPrice, grabPrice, imageUrl, hasModifiers, modifierIds } = body;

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
                modifierIds: modifierIds ? JSON.stringify(modifierIds) : null,
            },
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
