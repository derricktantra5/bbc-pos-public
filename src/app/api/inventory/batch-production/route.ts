import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkAndAlertLowStock } from "@/lib/stockAlert";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { locationId, outputItemId, outputQuantity, inputs } = body;

    // Validate inputs
    if (!locationId || !outputItemId || !outputQuantity || !inputs || inputs.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      let totalInputCost = 0;

      // 1. Deduct inputs and calculate total cost of raw materials used
      for (const input of inputs) {
        const inputInvItem = await tx.inventoryItem.findUnique({
          where: { id: input.inputItemId },
        });

        if (!inputInvItem) {
          throw new Error(`Raw material (ID: ${input.inputItemId}) not found`);
        }

        const inputStock = await tx.stock.findUnique({
          where: {
            locationId_inventoryItemId: {
              locationId,
              inventoryItemId: input.inputItemId,
            },
          },
        });

        // Convert recipe units (gram) to stock units (BOTTLE/BAG/etc)
        const unitsPerPkg = inputInvItem.unitsPerPkg || 1;
        const purchaseUnit = (inputInvItem as any).purchaseUnit;
        const stockDeductQty = purchaseUnit
          ? input.inputQuantity / unitsPerPkg
          : input.inputQuantity;

        if (!inputStock || inputStock.quantity < stockDeductQty) {
          throw new Error(`Insufficient stock for ${inputInvItem.name} at this location. Need ${stockDeductQty.toFixed(2)} ${purchaseUnit || inputInvItem.unit}, have ${inputStock?.quantity?.toFixed(2) || 0}.`);
        }

        // Deduct stock in purchase units
        const updatedInputStock = await tx.stock.update({
          where: { id: inputStock.id },
          data: { quantity: inputStock.quantity - stockDeductQty },
        });

        // StockLedger for input deduction (in purchase units, matching stock)
        await tx.stockLedger.create({
          data: {
            inventoryItemId: input.inputItemId,
            locationId,
            transactionType: "BATCH_INPUT",
            referenceId: outputItemId,
            quantityChange: -stockDeductQty,
            balance: updatedInputStock.quantity,
            costAtTime: inputInvItem.averageCost || 0,
          },
        });

        // Add to total cost (quantity * average cost of raw material)
        totalInputCost += input.inputQuantity * (inputInvItem.averageCost || 0);
      }

      // 2. Fetch the output Semi-Finished item to update MAC
      const outputInvItem = await tx.inventoryItem.findUnique({
        where: { id: outputItemId },
      });

      if (!outputInvItem) {
        throw new Error("Target output item not found");
      }

      // To find MAC, get overall systemic stock of the output item
      const overallOutputStockAgg = await tx.stock.aggregate({
        where: { inventoryItemId: outputItemId },
        _sum: { quantity: true },
      });

      const oldStockQty = overallOutputStockAgg._sum.quantity || 0;
      const oldAvgCost = outputInvItem.averageCost || 0;
      const newTotalQty = oldStockQty + outputQuantity;

      // Calculate new MAC for Semi-Finished good
      let newAverageCost = oldAvgCost;
      if (newTotalQty > 0) {
        newAverageCost = ((oldStockQty * oldAvgCost) + totalInputCost) / newTotalQty;
      }

      // 3. Update InventoryItem average cost
      await tx.inventoryItem.update({
        where: { id: outputItemId },
        data: { averageCost: newAverageCost },
      });

      // 4. Add stock to the output item at the given location
      const outputStock = await tx.stock.findUnique({
        where: {
          locationId_inventoryItemId: {
            locationId,
            inventoryItemId: outputItemId,
          },
        },
      });

      let outputBalance = outputQuantity;
      if (outputStock) {
        const updatedOutput = await tx.stock.update({
          where: { id: outputStock.id },
          data: { quantity: outputStock.quantity + outputQuantity },
        });
        outputBalance = updatedOutput.quantity;
      } else {
        await tx.stock.create({
          data: {
            locationId,
            inventoryItemId: outputItemId,
            quantity: outputQuantity,
            bufferLimit: 0,
          },
        });
      }

      // StockLedger for output addition
      await tx.stockLedger.create({
        data: {
          inventoryItemId: outputItemId,
          locationId,
          transactionType: "BATCH_OUTPUT",
          referenceId: outputItemId,
          quantityChange: outputQuantity,
          balance: outputBalance,
          costAtTime: newAverageCost,
        },
      });

      const deducredItemIds = inputs.map((i: any) => i.inputItemId);
      return { success: true, message: "Batch production successful", newAverageCost, deducredItemIds };
    });

    // Fire low stock check asynchronously
    checkAndAlertLowStock(result.deducredItemIds);

    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
