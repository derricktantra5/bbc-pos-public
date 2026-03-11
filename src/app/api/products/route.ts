import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const products = await prisma.product.findMany({
            orderBy: { createdAt: "desc" },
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
        const { name, category, basePrice, grabMarkup, imageUrl, hasModifiers } = body;

        if (!name || !category || basePrice === undefined) {
            return NextResponse.json(
                { error: "Name, category, and basePrice are required" },
                { status: 400 }
            );
        }

        const newProduct = await prisma.product.create({
            data: {
                name,
                category,
                basePrice: Number(basePrice),
                grabMarkup: Number(grabMarkup) || 0,
                imageUrl: imageUrl || null,
                hasModifiers: Boolean(hasModifiers),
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
