export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/members/[id]/wallet — topup wallet balance
export async function POST(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await request.json();
        const { amount, note } = body;

        if (!amount || Number(amount) <= 0) {
            return NextResponse.json({ error: "Amount must be positive" }, { status: 400 });
        }

        const member = await prisma.member.update({
            where: { id },
            data: {
                walletBalance: { increment: Number(amount) }
            }
        });

        console.log(`[Wallet] Topped up ${amount} for member ${id}. Note: ${note || "none"}`);

        return NextResponse.json({
            id: member.id,
            walletBalance: member.walletBalance,
            message: `Wallet topped up by Rp ${Number(amount).toLocaleString("id-ID")}`
        });
    } catch (error: any) {
        console.error("Wallet topup error:", error);
        return NextResponse.json({ error: "Failed to topup wallet" }, { status: 500 });
    }
}

// GET /api/members/[id]/wallet — get wallet balance
export async function GET(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const member = await prisma.member.findUnique({
            where: { id: params.id },
            select: { id: true, name: true, walletBalance: true }
        });
        if (!member) {
            return NextResponse.json({ error: "Member not found" }, { status: 404 });
        }
        return NextResponse.json(member);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
