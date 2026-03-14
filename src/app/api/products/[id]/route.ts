import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await request.json();
        const { name, categoryId, basePrice, gojekPrice, grabPrice, imageUrl, hasModifiers, modifierIds } = body;

        if (!name || basePrice === undefined) {
            return NextResponse.json(
                { error: "Name and basePrice are required" },
                { status: 400 }
            );
        }

        const updatedProduct = await prisma.product.update({
            where: { id },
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

        return NextResponse.json(updatedProduct);
    } catch (error) {
        console.error("Error updating product:", error);
        return NextResponse.json(
            { error: "Failed to update product" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;

        await prisma.product.delete({
            where: { id },
        });

        return NextResponse.json({ message: "Product deleted successfully" });
    } catch (error) {
        console.error("Error deleting product:", error);
        return NextResponse.json(
            { error: "Failed to delete product" },
            { status: 500 }
        );
    }
}
