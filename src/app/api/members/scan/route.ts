import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

/**
 * GET /api/members/scan?qr=<qrCode>
 * Resolves a scanned QR code UUID back to a full Member record.
 * Used by the POS QR scanner in the LoyaltyModal.
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const qrCode = searchParams.get('qr');

        if (!qrCode) {
            return NextResponse.json({ error: "QR code is required" }, { status: 400 });
        }

        const member = await prisma.member.findUnique({
            where: { qrCode },
            select: {
                id: true,
                name: true,
                phone: true,
                cupCount: true,
                qrCode: true,
            },
        });

        if (!member) {
            return NextResponse.json({ error: "Member not found. Invalid or unregistered QR code." }, { status: 404 });
        }

        return NextResponse.json(member);
    } catch (error) {
        console.error("Error scanning QR code:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
