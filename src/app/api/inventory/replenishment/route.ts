export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const cafeId = searchParams.get("cafeId");
        const warehouseId = searchParams.get("warehouseId");

        if (!cafeId || !warehouseId) {
            return NextResponse.json({ error: "cafeId and warehouseId are required" }, { status: 400 });
        }

        const [cafeLocation, warehouseLocation] = await Promise.all([
            prisma.location.findUnique({ where: { id: cafeId } }),
            prisma.location.findUnique({ where: { id: warehouseId } }),
        ]);

        if (!cafeLocation || !warehouseLocation) {
            return NextResponse.json({ error: "Invalid location IDs" }, { status: 400 });
        }

        // Fetch all cafe stocks with inventory item + supplier info
        const cafeStocks = await prisma.stock.findMany({
            where: { locationId: cafeId },
            include: {
                inventoryItem: {
                    include: { supplier: true }
                }
            }
        });

        // Fetch all warehouse stocks
        const warehouseStocks = await prisma.stock.findMany({
            where: { locationId: warehouseId },
            include: {
                inventoryItem: true
            }
        });

        const warehouseStockMap = new Map(
            warehouseStocks.map(s => [s.inventoryItemId, s])
        );

        // --- Cafe under-buffer items ---
        const cafeItems = [];
        for (const cs of cafeStocks) {
            const item = cs.inventoryItem;
            if (item.type === "SEMI_FINISHED") continue;

            const cafeBuffer = cs.bufferLimit > 0 ? cs.bufferLimit : (item.minStock ?? 0);
            if (cafeBuffer <= 0) continue;
            if (cs.quantity >= cafeBuffer) continue; // strictly under buffer only

            const shortageRaw = cafeBuffer - cs.quantity;
            const shortage = Math.ceil(shortageRaw);
            const ws = warehouseStockMap.get(item.id);
            const warehouseQty = ws?.quantity ?? 0;
            const warehouseBuffer = ws?.bufferLimit ?? 0;

            const availableFromWarehouse = Math.min(Math.floor(warehouseQty), shortage);
            const needFromPO = Math.max(0, shortage - availableFromWarehouse);
            const unitPrice = Math.round((item.averageCost ?? 0) * (item.unitsPerPkg ?? 1));

            cafeItems.push({
                inventoryItemId: item.id,
                name: item.name,
                purchaseUnit: (item as any).purchaseUnit ?? item.unit,
                cafeQty: cs.quantity,
                cafeBuffer,
                shortage,
                warehouseQty,
                warehouseBuffer,
                availableFromWarehouse,
                needFromPO,
                supplierId: item.supplierId ?? null,
                supplierName: item.supplier?.name ?? null,
                unitPrice,
            });
        }

        // Sort by name
        cafeItems.sort((a, b) => a.name.localeCompare(b.name));

        // --- Warehouse under-buffer items ---
        const warehouseShortages = [];
        for (const ws of warehouseStocks) {
            const item = ws.inventoryItem;
            if (item.type === "SEMI_FINISHED") continue;
            if (ws.bufferLimit <= 0) continue;
            if (ws.quantity >= ws.bufferLimit) continue; // strictly under buffer only

            const shortage = Math.ceil(ws.bufferLimit - ws.quantity);
            const unitPrice = Math.round((item.averageCost ?? 0) * (item.unitsPerPkg ?? 1));

            // Get supplier info (need to re-fetch with supplier since warehouseStocks doesn't include it)
            const fullItem = await prisma.inventoryItem.findUnique({
                where: { id: item.id },
                include: { supplier: true }
            });

            warehouseShortages.push({
                inventoryItemId: item.id,
                name: item.name,
                purchaseUnit: (item as any).purchaseUnit ?? item.unit,
                warehouseQty: ws.quantity,
                warehouseBuffer: ws.bufferLimit,
                shortage,
                supplierId: fullItem?.supplierId ?? null,
                supplierName: fullItem?.supplier?.name ?? null,
                unitPrice,
            });
        }

        warehouseShortages.sort((a, b) => a.name.localeCompare(b.name));

        return NextResponse.json({
            cafeLocation: { id: cafeLocation.id, name: cafeLocation.name },
            warehouseLocation: { id: warehouseLocation.id, name: warehouseLocation.name },
            cafeItems,
            warehouseShortages,
        });
    } catch (error) {
        console.error("[Replenishment] Error:", error);
        return NextResponse.json({ error: "Failed to fetch replenishment data" }, { status: 500 });
    }
}
