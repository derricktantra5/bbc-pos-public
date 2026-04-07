export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
    try {
        const po = await prisma.purchaseOrder.findUnique({
            where: { id: params.id },
            include: { receipts: true },
        });
        if (!po) return NextResponse.json({ error: "PO not found" }, { status: 404 });

        const unpaidReceipts = po.receipts.filter(r => r.paymentStatus === "UNPAID");
        if (unpaidReceipts.length === 0) return NextResponse.json({ error: "Semua receipt sudah PAID" }, { status: 400 });

        const totalToPay = unpaidReceipts.reduce((s, r) => s + r.amountBilled, 0);

        await prisma.$transaction(async (tx) => {
            for (const r of unpaidReceipts) {
                await tx.pOReceipt.update({ where: { id: r.id }, data: { paymentStatus: "PAID" } });
            }
            const apCoa = await tx.chartOfAccount.findFirst({ where: { code: "LI-01" } });
            const cashCoa = await tx.chartOfAccount.findFirst({ where: { code: "CASH-01" } });
            if (apCoa && cashCoa && totalToPay > 0) {
                await tx.journalEntry.create({
                    data: {
                        date: new Date(),
                        referenceId: params.id,
                        description: `PO Payment ${params.id.slice(0, 8)}`,
                        lines: { create: [
                            { coaId: apCoa.id, debit: totalToPay, credit: 0 },
                            { coaId: cashCoa.id, debit: 0, credit: totalToPay },
                        ]}
                    }
                });
            }
        });

        return NextResponse.json({ success: true, paidAmount: totalToPay });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
