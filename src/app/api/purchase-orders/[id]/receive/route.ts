import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "@/lib/fonnte";

export async function POST(req: Request, { params }: { params: { id: string } }) {
    try {
        const body = await req.json();
        const { items, isCredit, invoiceNumber, photoUrl } = body;

        const po = await prisma.purchaseOrder.findUnique({
            where: { id: params.id },
            include: { items: true }
        });

        if (!po) return NextResponse.json({ error: "PO not found" }, { status: 404 });

        let amountBilled = 0;
        let receiptId = "";

        await prisma.$transaction(async (tx) => {
            const receipt = await tx.pOReceipt.create({
                data: {
                    purchaseOrderId: po.id,
                    amountBilled: 0,
                    paymentStatus: (po as any).isPrepaid ? "PAID" : (isCredit ? "UNPAID" : "PAID"),
                    invoiceNumber: invoiceNumber ?? null,
                    photoUrl: photoUrl ?? null,
                }
            });
            receiptId = receipt.id;

            for (const reqItem of items) {
                const { poItemId, quantityReceived } = reqItem;
                const poItem = po.items.find((i: any) => i.id === poItemId);
                if (!poItem || quantityReceived <= 0) continue;

                const receivedValue = quantityReceived * poItem.unitPrice;
                amountBilled += receivedValue;

                await tx.pOReceiptItem.create({
                    data: {
                        receiptId: receipt.id,
                        poItemId: poItem.id,
                        quantityReceived: quantityReceived
                    }
                });

                await tx.purchaseOrderItem.update({
                    where: { id: poItem.id },
                    data: { quantityReceived: { increment: quantityReceived } }
                });

                const stocks = await tx.stock.findMany({
                    where: { inventoryItemId: poItem.inventoryItemId }
                });
                const currentStockTotal = stocks.reduce((acc: any, sum: any) => acc + sum.quantity, 0);

                const itemData = await tx.inventoryItem.findUnique({
                    where: { id: poItem.inventoryItemId }
                });

                if (itemData) {
                    const currentAvgCost = itemData.averageCost || 0;
                    const unitsPerPkg = itemData.unitsPerPkg || 1;
                    const newTotalStock = currentStockTotal + quantityReceived;
                    let newAvgCost = currentAvgCost;

                    // MAC per base unit (gram/ml): both sides in Rp, denominator in base units
                    // quantityReceived & currentStockTotal are in purchaseUnit (BAG/BOTTLE)
                    // unitPrice is Rp/purchaseUnit; averageCost is Rp/base-unit
                    if (newTotalStock > 0) {
                        newAvgCost = (
                            (currentStockTotal * unitsPerPkg * currentAvgCost) +
                            (quantityReceived * poItem.unitPrice)
                        ) / (newTotalStock * unitsPerPkg);
                    }

                    await tx.inventoryItem.update({
                        where: { id: poItem.inventoryItemId },
                        data: { averageCost: newAvgCost }
                    });

                    const existingStock = await tx.stock.findFirst({
                        where: {
                            locationId: po.locationId,
                            inventoryItemId: itemData.id
                        }
                    });

                    if (existingStock) {
                        await tx.stock.update({
                            where: { id: existingStock.id },
                            data: { quantity: { increment: quantityReceived } }
                        });
                    } else {
                        await tx.stock.create({
                            data: {
                                locationId: po.locationId,
                                inventoryItemId: itemData.id,
                                quantity: quantityReceived
                            }
                        });
                    }

                    const stockBalance = (existingStock?.quantity || 0) + quantityReceived;
                    await tx.stockLedger.create({
                        data: {
                            inventoryItemId: itemData.id,
                            locationId: po.locationId,
                            transactionType: "PO_RECEIVE",
                            referenceId: receipt.id,
                            quantityChange: quantityReceived,
                            balance: stockBalance,
                            costAtTime: poItem.unitPrice
                        }
                    });
                }
            }

            await tx.pOReceipt.update({
                where: { id: receipt.id },
                data: { amountBilled }
            });

            const updatedItems = await tx.purchaseOrderItem.findMany({
                where: { purchaseOrderId: po.id }
            });
            const allReceived = updatedItems.every((i: any) => i.quantityReceived >= i.quantityOrdered);
            const anyReceived = updatedItems.some((i: any) => i.quantityReceived > 0);

            await tx.purchaseOrder.update({
                where: { id: po.id },
                data: {
                    status: allReceived ? "COMPLETED" : (anyReceived ? "PARTIAL_RECEIVED" : "PENDING")
                }
            });

            if (amountBilled > 0) {
                let apCoa = await tx.chartOfAccount.findFirst({ where: { code: "LI-01" } });
                if (!apCoa) {
                    apCoa = await tx.chartOfAccount.create({
                        data: { code: "LI-01", name: "Accounts Payable", ledgerGroup: "LIABILITY" }
                    });
                }
                
                // Location-aware inventory COA (AS-07 cafe / AS-08 gudang), legacy INV-01 fallback
                const poLoc = await tx.location.findUnique({ where: { id: po.locationId } });
                const invCoaCode = poLoc?.type === "CAFE" ? "AS-07" : poLoc?.type === "WAREHOUSE" ? "AS-08" : "INV-01";
                const invCoa = await tx.chartOfAccount.findFirst({ where: { code: invCoaCode } })
                    ?? await tx.chartOfAccount.findFirst({ where: { code: "INV-01" } });
                let cashCoa = await tx.chartOfAccount.findFirst({ where: { name: { contains: "Cash" } } });
                
                // Determine credit account: prepaid → Cash (already paid), credit → AP, COD → Cash
                const isPrepaid = (po as any).isPrepaid;
                const creditCoa = isPrepaid ? (cashCoa?.id || apCoa.id)
                    : isCredit ? apCoa.id
                    : (cashCoa?.id || apCoa.id);

                if (invCoa) {
                    // PPN Masukan (Input Tax) — only if enabled in tax settings
                    const settings = await tx.storeSetting.findFirst();
                    const ppnEnabled = settings?.ppnEnabled && (settings?.ppnRate || 0) > 0;
                    const ppnRate = ppnEnabled ? (settings!.ppnRate / 100) : 0;

                    const lines: { coaId: string; debit: number; credit: number }[] = [];

                    if (ppnEnabled) {
                        // Inventory recorded NET of PPN (input tax recoverable)
                        const baseAmount = amountBilled / (1 + ppnRate);
                        const ppnAmount = amountBilled - baseAmount;
                        let ppnInCoa = await tx.chartOfAccount.findFirst({ where: { code: "AS-PPN-IN-01" } })
                            ?? await tx.chartOfAccount.create({ data: { code: "AS-PPN-IN-01", name: "PPN Masukan (Input Tax)", ledgerGroup: "ASSET" } });
                        lines.push({ coaId: invCoa.id, debit: baseAmount, credit: 0 });
                        lines.push({ coaId: ppnInCoa.id, debit: ppnAmount, credit: 0 });
                        lines.push({ coaId: creditCoa, debit: 0, credit: amountBilled });
                    } else {
                        lines.push({ coaId: invCoa.id, debit: amountBilled, credit: 0 });
                        lines.push({ coaId: creditCoa, debit: 0, credit: amountBilled });
                    }

                    await tx.journalEntry.create({
                        data: {
                            date: new Date(),
                            referenceId: receipt.id,
                            description: `PO Receipt ${po.id.substring(0, 5)} - ${isPrepaid ? "Prepaid" : isCredit ? "Credit" : "Cash"} Goods Arrival`,
                            lines: { create: lines },
                        }
                    });
                }

                // Create AP payment record for non-credit receipts
                if ((!isCredit || isPrepaid) && cashCoa) {
                    await tx.aPPayment.create({
                        data: {
                            receiptId: receipt.id,
                            amount: amountBilled,
                            method: isPrepaid ? "PREPAID" : "CASH"
                        }
                    });
                }
            }
        });

        // Send WA notification (after transaction)
        const poWithDetails = await prisma.purchaseOrder.findUnique({
            where: { id: params.id },
            include: {
                items: { include: { inventoryItem: { select: { name: true, purchaseUnit: true, unit: true } } } }
            }
        });
        const supplier = (po as any).legacySupplier || "Supplier";
        const date = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
        const itemLines = items
            .filter((i: any) => i.quantityReceived > 0)
            .map((reqItem: any) => {
                const poItem = poWithDetails?.items.find((pi: any) => pi.id === reqItem.poItemId);
                const unit = poItem?.inventoryItem?.purchaseUnit || poItem?.inventoryItem?.unit || "";
                return `- ${poItem?.inventoryItem?.name || "Item"} × ${reqItem.quantityReceived} ${unit}`;
            }).join("\n");
        const waMsg = `📦 BARANG DITERIMA\nSupplier: ${supplier}\n${itemLines}${invoiceNumber ? `\n📄 Surat Jalan: ${invoiceNumber}` : ""}\n🕐 ${date}`;
        sendWhatsappMessage(waMsg, undefined, "inventory").catch(() => {});
        sendWhatsappMessage(waMsg, process.env.OPENCLAW_WA_BARISTA).catch(() => {});

        return NextResponse.json({ success: true, receiptId });
    } catch (error: any) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
