export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "@/lib/fonnte";

/**
 * POST /api/inventory/direct-receive
 *
 * Direct receive flow — barang masuk DI LUAR PO normal (lupa input PO,
 * walk-in delivery, pastry harian dari supplier internal, dll).
 *
 * Auto-creates a synthetic PurchaseOrder (source="direct_receive") +
 * POReceipt + line items, then runs the same Moving Avg Cost + stock +
 * journal flow as a normal PO receipt.
 *
 * Body:
 *   {
 *     locationId: string,
 *     supplier?: string,           // free-text supplier name (legacy field)
 *     invoiceNumber?: string,
 *     photoUrl?: string,
 *     notes?: string,
 *     items: [{ inventoryItemId, quantity, unitPrice }]
 *   }
 */
export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { locationId, supplierId, supplier, invoiceNumber, photoUrl, notes, items, date } = body;

        // Optional backdate. Falls back to NOW. Used when stock was physically
        // received earlier but forgot to be input.
        const receivedAt: Date = date ? new Date(date) : new Date();
        if (date && isNaN(receivedAt.getTime())) {
            return NextResponse.json({ error: "Invalid date" }, { status: 400 });
        }

        if (!locationId) return NextResponse.json({ error: "locationId required" }, { status: 400 });
        if (!Array.isArray(items) || items.length === 0) {
            return NextResponse.json({ error: "items array required" }, { status: 400 });
        }

        for (const it of items) {
            if (!it.inventoryItemId || !(it.quantity > 0) || !(it.unitPrice >= 0)) {
                return NextResponse.json({ error: "every item needs inventoryItemId, quantity > 0, unitPrice >= 0" }, { status: 400 });
            }
        }

        // Single-supplier receive: if supplierId provided, all items must belong to it
        if (supplierId) {
            const itemIds = items.map((i: any) => i.inventoryItemId);
            const itemsCheck = await prisma.inventoryItem.findMany({
                where: { id: { in: itemIds } },
                select: { id: true, name: true, supplierId: true },
            });
            const mismatch = itemsCheck.find(i => i.supplierId !== supplierId);
            if (mismatch) {
                return NextResponse.json({
                    error: `Item "${mismatch.name}" tidak terdaftar di supplier ini. Buat receive baru untuk supplier yang berbeda.`,
                }, { status: 400 });
            }
        }

        const totalAmount = items.reduce((s: number, it: any) => s + (it.quantity * it.unitPrice), 0);

        let result: { poId: string; receiptId: string; lineCount: number };

        await prisma.$transaction(async (tx) => {
            // 1. Create synthetic PO
            const po = await tx.purchaseOrder.create({
                data: {
                    locationId,
                    supplierId: supplierId || undefined,
                    legacySupplier: supplier || null,
                    date: receivedAt,
                    status: "COMPLETED",
                    totalAmount,
                    isPrepaid: true, // Always paid (no AP entry needed for direct receive)
                    source: "direct_receive",
                },
            });

            // 2. Create PO items
            const poItems: { id: string; inventoryItemId: string; quantity: number; unitPrice: number }[] = [];
            for (const it of items) {
                const poItem = await tx.purchaseOrderItem.create({
                    data: {
                        purchaseOrderId: po.id,
                        inventoryItemId: it.inventoryItemId,
                        quantityOrdered: it.quantity,
                        quantityReceived: it.quantity,
                        unitPrice: it.unitPrice,
                        subtotal: it.quantity * it.unitPrice,
                    },
                });
                poItems.push({ id: poItem.id, inventoryItemId: it.inventoryItemId, quantity: it.quantity, unitPrice: it.unitPrice });
            }

            // 3. Create POReceipt
            const receipt = await tx.pOReceipt.create({
                data: {
                    purchaseOrderId: po.id,
                    amountBilled: totalAmount,
                    paymentStatus: "PAID",
                    invoiceNumber: invoiceNumber ?? null,
                    photoUrl: photoUrl ?? null,
                },
            });

            // 4. For each line: Receipt item, MAC update, stock add, ledger
            for (const pi of poItems) {
                await tx.pOReceiptItem.create({
                    data: {
                        receiptId: receipt.id,
                        poItemId: pi.id,
                        quantityReceived: pi.quantity,
                    },
                });

                const stocks = await tx.stock.findMany({ where: { inventoryItemId: pi.inventoryItemId } });
                const currentStockTotal = stocks.reduce((acc: number, s: any) => acc + s.quantity, 0);

                const itemData = await tx.inventoryItem.findUnique({ where: { id: pi.inventoryItemId } });
                if (!itemData) continue;

                const currentAvgCost = itemData.averageCost || 0;
                const unitsPerPkg = itemData.unitsPerPkg || 1;
                const newTotalStock = currentStockTotal + pi.quantity;
                let newAvgCost = currentAvgCost;
                if (newTotalStock > 0) {
                    newAvgCost = (
                        (currentStockTotal * unitsPerPkg * currentAvgCost) +
                        (pi.quantity * pi.unitPrice)
                    ) / (newTotalStock * unitsPerPkg);
                }

                await tx.inventoryItem.update({
                    where: { id: pi.inventoryItemId },
                    data: { averageCost: newAvgCost },
                });

                const existingStock = await tx.stock.findFirst({
                    where: { locationId, inventoryItemId: itemData.id },
                });

                if (existingStock) {
                    await tx.stock.update({
                        where: { id: existingStock.id },
                        data: { quantity: { increment: pi.quantity } },
                    });
                } else {
                    await tx.stock.create({
                        data: { locationId, inventoryItemId: itemData.id, quantity: pi.quantity },
                    });
                }

                const stockBalance = (existingStock?.quantity || 0) + pi.quantity;
                await tx.stockLedger.create({
                    data: {
                        inventoryItemId: itemData.id,
                        locationId,
                        transactionType: "DIRECT_RECEIVE",
                        referenceId: receipt.id,
                        quantityChange: pi.quantity,
                        balance: stockBalance,
                        costAtTime: pi.unitPrice,
                        date: receivedAt,
                    },
                });
            }

            // 5. Journal entry: Dr Inventory (location-aware) / Cr Cash
            // Use AS-07 (Cafe) or AS-08 (Gudang) per location, fall back to INV-01
            const loc = await tx.location.findUnique({ where: { id: locationId } });
            const invCoaCode = loc?.type === "CAFE" ? "AS-07" : loc?.type === "WAREHOUSE" ? "AS-08" : "INV-01";
            const invCoa = await tx.chartOfAccount.findFirst({ where: { code: invCoaCode } })
                ?? await tx.chartOfAccount.findFirst({ where: { code: "INV-01" } });
            const cashCoa = await tx.chartOfAccount.findFirst({ where: { code: "CASH-01" } });

            if (invCoa && cashCoa && totalAmount > 0) {
                await tx.journalEntry.create({
                    data: {
                        date: receivedAt,
                        referenceId: receipt.id,
                        description: `Direct Receive ${supplier ? `from ${supplier} ` : ""}— ${items.length} item(s)`,
                        lines: {
                            create: [
                                { coaId: invCoa.id, debit: totalAmount, credit: 0 },
                                { coaId: cashCoa.id, debit: 0, credit: totalAmount },
                            ],
                        },
                    },
                });
            }

            result = { poId: po.id, receiptId: receipt.id, lineCount: items.length };
        });

        // WA notification (best-effort, post-transaction)
        try {
            const itemDetails = await prisma.inventoryItem.findMany({
                where: { id: { in: items.map((i: any) => i.inventoryItemId) } },
                select: { id: true, name: true, unit: true, purchaseUnit: true },
            });
            const itemMap = new Map(itemDetails.map(i => [i.id, i]));
            const dateStr = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
            const itemLines = items.map((i: any) => {
                const it = itemMap.get(i.inventoryItemId);
                const unit = it?.purchaseUnit || it?.unit || "";
                return `- ${it?.name || "Item"} × ${i.quantity} ${unit} @ Rp ${i.unitPrice.toLocaleString("id-ID")}`;
            }).join("\n");
            const waMsg = `📦 *DIRECT RECEIVE*\n${supplier ? `Supplier: ${supplier}\n` : ""}${itemLines}${invoiceNumber ? `\n📄 ${invoiceNumber}` : ""}${notes ? `\n📝 ${notes}` : ""}\n💰 Total: Rp ${totalAmount.toLocaleString("id-ID")}\n🕐 ${dateStr}`;
            sendWhatsappMessage(waMsg, undefined, "inventory").catch(() => {});
        } catch { /* ignore WA errors */ }

        return NextResponse.json({ success: true, ...result! }, { status: 201 });
    } catch (error: any) {
        console.error("[Direct Receive]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
