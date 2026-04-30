import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "./fonnte";

export async function checkAndAlertLowStock(inventoryItemIds: string[]) {
  try {
    // 1. Fetch the affected items with their current stock and properties
    const items = await prisma.inventoryItem.findMany({
      where: {
        id: { in: inventoryItemIds },
      },
      include: {
        stocks: {
          include: {
            location: true,
          }
        }
      },
    });

    const alertMessages: string[] = [];

    // 2. Check each item. Does any branch stock drop below the MinStock, or global aggregate?
    for (const item of items) {
      if (item.minStock === null || item.minStock === 0) continue; // skip if no limit defined

      const totalStock = item.stocks.reduce((acc, curr) => acc + curr.quantity, 0);

      // Warning Condition
      if (totalStock < item.minStock) {
        const displayUnit = (item as any).purchaseUnit || item.unit;
        const displayStock = Math.round(totalStock * 100) / 100;
        alertMessages.push(
          `🔴 *Peringatan Stok Kurang!*\n` +
          `Barang: *${item.name}*\n` +
          `Sisa Stok: *${displayStock}* ${displayUnit}\n` +
          `Batas Minimum: *${item.minStock}* ${displayUnit}\n` +
          `Mohon segera ajukan Purchase Order atau Stock Transfer.`
        );
      }
    }

    if (alertMessages.length > 0) {
      const payload = alertMessages.join("\n\n---\n\n");
      // Fire and forget
      sendWhatsappMessage(payload);
    }
  } catch (error) {
    console.error("[LowStockAlert] Error evaluating low stock alerts:", error);
  }
}
