export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const receipts = await prisma.pOReceipt.findMany({
            where: {
                paymentStatus: { in: ["UNPAID", "PARTIAL"] }
            },
            include: {
                purchaseOrder: {
                    include: {
                        supplier: true,
                        location: true
                    }
                },
                payments: true
            },
            orderBy: { date: 'asc' }
        });

        const data = receipts.map((r: any) => {
            const paidAmount = r.payments.reduce((sum: number, p: any) => sum + p.amount, 0);
            return {
                id: r.id,
                referenceId: r.id.substring(0, 8),
                poId: r.purchaseOrderId,
                poRef: r.purchaseOrder.id.substring(0, 8),
                date: r.date,
                supplier: r.purchaseOrder.supplier?.name || r.purchaseOrder.legacySupplier || "Unknown",
                location: r.purchaseOrder.location?.name || "-",
                amountBilled: r.amountBilled,
                previousPaidAmount: paidAmount,
                remainingBalance: r.amountBilled - paidAmount,
                status: r.paymentStatus
            };
        });

        return NextResponse.json(data);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { receiptId, amount, date } = body;
        const method: string = body.method || "BANK_TRANSFER";

        const receipt = await prisma.pOReceipt.findUnique({
            where: { id: receiptId },
            include: { 
                purchaseOrder: true,
                payments: true 
            }
        });

        if (!receipt) return NextResponse.json({ error: "Receipt not found" }, { status: 404 });

        const previousPaidAmount = receipt.payments.reduce((sum: number, p: any) => sum + p.amount, 0);
        const newPaidAmount = previousPaidAmount + Number(amount);
        const remainingBalance = receipt.amountBilled - newPaidAmount;

        const status = remainingBalance <= 0 ? "PAID" : "PARTIAL";

        const payment = await prisma.$transaction(async (tx) => {
            const pay = await tx.aPPayment.create({
                data: {
                    receiptId,
                    amount: Number(amount),
                    method: method,
                    date: date ? new Date(date) : new Date()
                }
            });

            await tx.pOReceipt.update({
                where: { id: receiptId },
                data: { paymentStatus: status }
            });

            // Ledger logic for AP Payment
            const apCoa = await tx.chartOfAccount.findFirst({ where: { code: "LI-01" } });
            
            let cashCoa = null;
            if (method.toLowerCase().includes("bank") || method.toLowerCase().includes("transfer")) {
                cashCoa = await tx.chartOfAccount.findFirst({ where: { name: { contains: "Bank" } } });
            } else {
                cashCoa = await tx.chartOfAccount.findFirst({ where: { name: { contains: "Cash" } } });
            }
            if (!cashCoa) cashCoa = await tx.chartOfAccount.findFirst({ where: { code: "AS-01" } }); // fallback

            if (apCoa && cashCoa) {
                await tx.journalEntry.create({
                    data: {
                        date: date ? new Date(date) : new Date(),
                        referenceId: pay.id,
                        description: `AP Payment to Supplier - PO Rec ${receipt.id.substring(0,5)}`,
                        lines: {
                            create: [
                                { coaId: apCoa.id, debit: Number(amount), credit: 0 }, // debit liability (reduce)
                                { coaId: cashCoa.id, debit: 0, credit: Number(amount) } // credit asset (reduce)
                            ]
                        }
                    }
                });
            }

            return pay;
        });

        return NextResponse.json(payment, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
