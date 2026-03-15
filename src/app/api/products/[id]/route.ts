import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await request.json();
        const { name, categoryId, basePrice, gojekPrice, grabPrice, imageUrl, hasModifiers, modifierIds, variants } = body;

        if (!name || basePrice === undefined) {
            return NextResponse.json(
                { error: "Name and basePrice are required" },
                { status: 400 }
            );
        }

        // Handle variants updates separately to avoid complex nested writes with both creates/updates/deletes
        if (variants) {
            const currentVariants = await prisma.productVariant.findMany({ where: { productId: id } });
            const variantIdsToKeep = variants.filter((v: any) => v.id).map((v: any) => v.id);
            
            // Delete variants not in the new list (soft delete or hard delete depending on foreign keys)
            // Hard delete for now:
            await prisma.productVariant.deleteMany({
                where: {
                    productId: id,
                    id: { notIn: variantIdsToKeep }
                }
            });

            // Upsert remaining variants
            for (let i = 0; i < variants.length; i++) {
                const v = variants[i];
                if (v.id) {
                    await prisma.productVariant.update({
                        where: { id: v.id },
                        data: { name: v.name, sku: v.sku || null, price: Number(v.price), gojekPrice: v.gojekPrice ? Number(v.gojekPrice) : null, grabPrice: v.grabPrice ? Number(v.grabPrice) : null, sortOrder: i, stock: Number(v.stock) || 0, isActive: v.isActive ?? true }
                    });
                } else {
                    await prisma.productVariant.create({
                        data: { productId: id, name: v.name, sku: v.sku || null, price: Number(v.price), gojekPrice: v.gojekPrice ? Number(v.gojekPrice) : null, grabPrice: v.grabPrice ? Number(v.grabPrice) : null, sortOrder: i, stock: Number(v.stock) || 0, isActive: v.isActive ?? true }
                    });
                }
            }
        } else {
             // If variants is explicitly passed as empty array, delete all.
             // If undefined, do nothing.
             if (body.variants === null || (Array.isArray(body.variants) && body.variants.length === 0)) {
                 await prisma.productVariant.deleteMany({ where: { productId: id } });
             }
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
            },
            include: {
                variants: true
            }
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
