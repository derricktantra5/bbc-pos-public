export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const promos = await prisma.promo.findMany({
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(promos);
    } catch (error) {
        console.error("Error fetching promos:", error);
        return NextResponse.json(
            { error: "Failed to fetch promos" },
            { status: 500 }
        );
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { name, scope, type, value, isActive, targetIds } = body;

        if (!name || !scope || !type || value === undefined) {
            return NextResponse.json(
                { error: "Name, scope, type, and value are required" },
                { status: 400 }
            );
        }

        const newPromo = await prisma.promo.create({
            data: {
                name,
                scope,
                type,
                value: Number(value),
                isActive: isActive ?? true,
                targetIds: targetIds ? JSON.stringify(targetIds) : null,
            },
        });

        return NextResponse.json(newPromo, { status: 201 });
    } catch (error) {
        console.error("Error creating promo:", error);
        return NextResponse.json(
            { error: "Failed to create promo" },
            { status: 500 }
        );
    }
}
