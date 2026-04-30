export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const taxes = await prisma.tax.findMany({
            where: { isActive: true },
            orderBy: { createdAt: "asc" },
        });
        return NextResponse.json(taxes);
    } catch (error) {
        console.error("Error fetching taxes:", error);
        return NextResponse.json(
            { error: "Failed to fetch taxes" },
            { status: 500 }
        );
    }
}
