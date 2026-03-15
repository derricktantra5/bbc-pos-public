import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { transactionId, voidReason } = body;

        if (!transactionId || !voidReason) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        return await prisma.$transaction(async (tx) => {
            // 1. Fetch transaction and verify it's not already voided
            const transaction = await tx.transaction.findUnique({
                where: { id: transactionId },
                include: { items: { include: { product: { include: { recipes: true } } } } }
            });

            if (!transaction) {
                return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
            }

            if (transaction.status === "VOIDED") {
                return NextResponse.json({ error: "Transaction already voided" }, { status: 400 });
            }

            // 2. Void Transaction entry
            const updatedTx = await tx.transaction.update({
                where: { id: transactionId },
                data: { status: "VOIDED", voidReason }
            });

            return NextResponse.json(updatedTx);
        });

    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ error: e.message || "Internal Server Error" }, { status: 500 });
    }
}
