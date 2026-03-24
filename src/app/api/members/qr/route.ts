import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import QRCode from "qrcode";

export const dynamic = 'force-dynamic';

/**
 * GET /api/members/qr?id=<memberId>
 * Returns a QR code data URL for the given member.
 * The QR encodes the member's `qrCode` UUID, which the POS scanner can resolve.
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const memberId = searchParams.get('id');

        if (!memberId) {
            return NextResponse.json({ error: "Member ID is required" }, { status: 400 });
        }

        const member = await prisma.member.findUnique({
            where: { id: memberId },
            select: { id: true, name: true, phone: true, qrCode: true },
        });

        if (!member) {
            return NextResponse.json({ error: "Member not found" }, { status: 404 });
        }

        // If member doesn't have a QR code yet (existing members), generate one now
        let qrIdentifier = member.qrCode;
        if (!qrIdentifier) {
            const { v4: uuidv4 } = await import("uuid");
            qrIdentifier = uuidv4();
            await prisma.member.update({
                where: { id: memberId },
                data: { qrCode: qrIdentifier },
            });
        }

        // Generate QR code as data URL (PNG)
        const qrDataUrl = await QRCode.toDataURL(qrIdentifier, {
            errorCorrectionLevel: 'H',
            width: 300,
            margin: 2,
            color: {
                dark: '#1a1a2e',
                light: '#ffffff',
            },
        });

        return NextResponse.json({
            memberId: member.id,
            name: member.name,
            phone: member.phone,
            qrCode: qrIdentifier,
            qrDataUrl,
        });
    } catch (error) {
        console.error("Error generating QR code:", error);
        return NextResponse.json({ error: "Failed to generate QR code" }, { status: 500 });
    }
}
