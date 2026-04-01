import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const body = await request.json();
    const { status } = body;

    if (status !== "COMPLETED") {
      // Currently only supporting moving to COMPLETED status
      return NextResponse.json({ error: "Only status update to COMPLETED is supported right now" }, { status: 400 });
    }

    // Wrap almost everything in a Prisma Interactive Transaction 
    // to ensure atomic operations (Update PO, Update Stocks, Update Average Costs, Create Expense)
    const result = await prisma.$transaction(async (tx) => {
      // 1. Fetch the existing PO
      const po = await tx.purchaseOrder.findUnique({
        where: { id },
        include: { items: true, supplier: true },
      });

      if (!po) throw new Error("Purchase Order not found");
      if (po.status === "COMPLETED") throw new Error("Purchase Order is already completed.");

      // 2. Loop through items to recalculate MAC and update stock
      for (const item of po.items) {
        // Fetch current InventoryItem to get current averageCost
        const invItem = await tx.inventoryItem.findUnique({
          where: { id: item.inventoryItemId },
        });

        if (!invItem) throw new Error(`InventoryItem ${item.inventoryItemId} not found`);

        // Fetch current overall stock regardless of location to calculate accurately 
        // Or aggregate by total system quantity? Standard MAC implies system-wide average cost.
        // Let's sum systemic stock for the MAC formula:
        const totalSystemStockAggregate = await tx.stock.aggregate({
          where: { inventoryItemId: item.inventoryItemId },
          _sum: { quantity: true },
        });

        const oldStockQty = totalSystemStockAggregate._sum.quantity || 0;
        const oldAvgCost = invItem.averageCost || 0;
        
        const poQty = item.quantityOrdered;
        const poUnitPrice = item.unitPrice;

        // Moving Average Cost Formula:
        // MAC = ((OldStock * OldAvgCost) + (NewStock * NewPOPrice)) / (OldStock + NewStock)
        const newTotalQty = oldStockQty + poQty;
        // Avoid division by zero
        let newAverageCost = oldAvgCost;
        if (newTotalQty > 0) {
          newAverageCost = ((oldStockQty * oldAvgCost) + (poQty * poUnitPrice)) / newTotalQty;
        }

        // 3. Update InventoryItem average cost
        await tx.inventoryItem.update({
          where: { id: item.inventoryItemId },
          data: { averageCost: newAverageCost },
        });

        // 4. Upsert Stock to the targeted Location
        // Fetch existing stock entry for this targeted location
        const existingStock = await tx.stock.findUnique({
          where: {
            locationId_inventoryItemId: {
              locationId: po.locationId,
              inventoryItemId: item.inventoryItemId,
            }
          }
        });

        if (existingStock) {
          await tx.stock.update({
            where: { id: existingStock.id },
            data: { quantity: existingStock.quantity + poQty },
          });
        } else {
          await tx.stock.create({
            data: {
              locationId: po.locationId,
              inventoryItemId: item.inventoryItemId,
              quantity: poQty,
              bufferLimit: 0, // default
            }
          });
        }
      }

      // 5. Create proper double-entry journal for the PO receipt
      // Debit Inventory Asset (INV-01) / Credit Cash & Bank (CASH-01)
      const invCoa = await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } })
        || await tx.chartOfAccount.create({ data: { code: "INV-01", name: "Inventory Asset", ledgerGroup: "ASSET" } });
      const cashCoa = await tx.chartOfAccount.findUnique({ where: { code: "CASH-01" } })
        || await tx.chartOfAccount.create({ data: { code: "CASH-01", name: "Cash & Bank", ledgerGroup: "CASH" } });

      await tx.journalEntry.create({
        data: {
          description: `PO Receipt - #${po.id.slice(-6)} from ${po.supplier?.name || "Supplier"}`,
          lines: {
            create: [
              { coaId: invCoa.id, debit: po.totalAmount, credit: 0 },  // Inventory Asset ↑
              { coaId: cashCoa.id, debit: 0, credit: po.totalAmount },  // Cash ↓
            ]
          }
        }
      });

      // 6. Mark PO as COMPLETED
      const updatedPo = await tx.purchaseOrder.update({
        where: { id },
        data: { status: "COMPLETED" },
      });

      return updatedPo;
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("PUT Purchase Order Error:", error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;

    const po = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: { items: true, receipts: true },
    });

    if (!po) {
      return NextResponse.json({ error: "Purchase Order not found" }, { status: 404 });
    }

    if (po.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Cannot delete a COMPLETED Purchase Order. Stock and journal entries have already been recorded." },
        { status: 400 }
      );
    }

    if (po.receipts.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete PO with existing receipts. Cancel it instead." },
        { status: 400 }
      );
    }

    // Delete items first (FK constraint), then the PO
    await prisma.$transaction([
      prisma.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } }),
      prisma.purchaseOrder.delete({ where: { id } }),
    ]);

    return NextResponse.json({ success: true, id });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("DELETE Purchase Order Error:", error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
