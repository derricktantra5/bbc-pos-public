import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { locationId, openedAt, expectedCash, actualCash, startingCash, shiftType } = body;

        if (!locationId || !openedAt) {
            return NextResponse.json({ error: "Missing required shift data" }, { status: 400 });
        }

        const shift = await prisma.shift.create({
            data: {
                locationId,
                openedAt: new Date(openedAt),
                closedAt: new Date(),
                startingCash: Number(startingCash) || 0,
                expectedCash: Number(expectedCash) || 0,
                actualCash: Number(actualCash) || 0,
                shiftType: shiftType || "PAGI",
            }
        });

        return NextResponse.json(shift, { status: 201 });
    } catch (error: any) {
        console.error("Error closing shift:", error);
        return NextResponse.json({ error: "Failed to close shift" }, { status: 500 });
    }
}
