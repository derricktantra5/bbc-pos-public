import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "@/lib/fonnte";

export async function GET() {
  try {
    const transfers = await prisma.stockTransfer.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        fromLocation: true,
        toLocation: true,
        items: {
          include: {
            inventoryItem: true,
          }
        }
      }
    });
    return NextResponse.json(transfers);
  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fromLocationId, toLocationId, items } = body;

    if (!fromLocationId || !toLocationId || !items || items.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Pre-check: fetch all inventory items + current warehouse stock
    const inventoryItemIds = items.map((i: any) => i.inventoryItemId);
    const [invItems, sourceStocks] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: { id: { in: inventoryItemIds } },
        include: { supplier: true },
      }),
      prisma.stock.findMany({
        where: { locationId: fromLocationId, inventoryItemId: { in: inventoryItemIds } },
      }),
    ]);

    const invMap = Object.fromEntries(invItems.map(i => [i.id, i]));
    const stockMap = Object.fromEntries(sourceStocks.map(s => [s.inventoryItemId, s]));

    // Determine actual transfer qty (capped at available) and shortfalls
    type Shortfall = { name: string; unit: string; requested: number; available: number; shortage: number; supplierId: string | null; unitPrice: number; invId: string; };
    const shortfalls: Shortfall[] = [];
    const transferItems: { inventoryItemId: string; quantity: number }[] = [];

    for (const item of items) {
      const invItem = invMap[item.inventoryItemId];
      const stock = stockMap[item.inventoryItemId];
      const available = stock?.quantity ?? 0;
      const requested = Number(item.quantity);
      const actual = Math.min(requested, available);

      if (actual > 0) {
        transferItems.push({ inventoryItemId: item.inventoryItemId, quantity: actual });
      }

      if (actual < requested) {
        shortfalls.push({
          name: invItem?.name ?? item.inventoryItemId,
          unit: invItem?.unit ?? "",
          requested,
          available,
          shortage: requested - actual,
          supplierId: invItem?.supplierId ?? null,
          unitPrice: (invItem?.averageCost ?? 0) * (invItem?.unitsPerPkg ?? 1),
          invId: item.inventoryItemId,
        });
      }
    }

    // Create transfer (only items with actual qty > 0)
    let transfer = null;
    if (transferItems.length > 0) {
      transfer = await prisma.$transaction(async (tx) => {
        const newTransfer = await tx.stockTransfer.create({
          data: {
            fromLocationId,
            toLocationId,
            status: "IN_TRANSIT",
            items: {
              create: transferItems.map(i => ({
                inventoryItemId: i.inventoryItemId,
                quantity: i.quantity,
              })),
            },
          },
          include: { items: { include: { inventoryItem: true } } }
        });

        for (const item of newTransfer.items) {
          const sourceStock = await tx.stock.findUnique({
            where: { locationId_inventoryItemId: { locationId: fromLocationId, inventoryItemId: item.inventoryItemId } }
          });

          const updatedSource = await tx.stock.update({
            where: { id: sourceStock!.id },
            data: { quantity: { decrement: item.quantity } }
          });

          await tx.stockLedger.create({
            data: {
              inventoryItemId: item.inventoryItemId,
              locationId: fromLocationId,
              transactionType: "TRANSFER_OUT",
              referenceId: newTransfer.id,
              quantityChange: -item.quantity,
              balance: updatedSource.quantity,
              costAtTime: item.inventoryItem.averageCost || 0,
            }
          });
        }

        return newTransfer;
      });
    }

    // Auto-create PO per supplier for shortfall items
    const autoPOs: { supplier: string; items: string[] }[] = [];
    if (shortfalls.length > 0) {
      // Group shortfalls by supplierId (null = no supplier)
      const bySupplier = new Map<string, Shortfall[]>();
      for (const s of shortfalls) {
        const key = s.supplierId ?? "__none__";
        if (!bySupplier.has(key)) bySupplier.set(key, []);
        bySupplier.get(key)!.push(s);
      }

      for (const [supplierId, sfItems] of Array.from(bySupplier.entries())) {
        const totalAmount = sfItems.reduce((sum, s) => sum + s.shortage * s.unitPrice, 0);
        const po = await prisma.purchaseOrder.create({
          data: {
            supplierId: supplierId === "__none__" ? null : supplierId,
            locationId: fromLocationId, // deliver to warehouse
            status: "PENDING",
            totalAmount,
            items: {
              create: sfItems.map(s => ({
                inventoryItemId: s.invId,
                quantityOrdered: s.shortage,
                unitPrice: s.unitPrice,
                subtotal: s.shortage * s.unitPrice,
                quantityReceived: 0,
              })),
            },
          },
          include: { supplier: true },
        });

        autoPOs.push({
          supplier: po.supplier?.name ?? "Supplier tidak diketahui",
          items: sfItems.map(s => `${s.name} (${s.shortage} ${s.unit})`),
        });
      }

      // Send WA notification
      const fromLoc = await prisma.location.findUnique({ where: { id: fromLocationId } });
      const toLoc = await prisma.location.findUnique({ where: { id: toLocationId } });

      // Compact numbered shortfall list — just show shortage, skip redundant "butuh/tersedia"
      const shortfallLines = shortfalls
        .map((s, i) => `${i + 1}. *${s.name}* — kurang *${s.shortage} ${s.unit}*`)
        .join("\n");

      // PO lines: supplier name → item names only (qty already shown above)
      const noSupplierItems = autoPOs
        .filter(po => po.supplier === "Supplier tidak diketahui")
        .flatMap(po => po.items.map(it => it.split(" (")[0])); // strip "(qty UNIT)"

      const knownPOLines = autoPOs
        .filter(po => po.supplier !== "Supplier tidak diketahui")
        .map(po => {
          const names = po.items.map(it => it.split(" (")[0]).join(", ");
          return `📋 *${po.supplier}* — ${names}`;
        });

      if (noSupplierItems.length > 0) {
        knownPOLines.push(
          `📋 *(tanpa supplier)* — ${noSupplierItems.join(", ")}`
        );
      }

      const poLines = knownPOLines.join("\n");

      const message =
        `⚠️ *STOK GUDANG KURANG*\n` +
        `📍 *${fromLoc?.name ?? fromLocationId} → ${toLoc?.name ?? toLocationId}*\n\n` +
        `*Kekurangan (${shortfalls.length} item):*\n${shortfallLines}\n\n` +
        `*PO Pending (${autoPOs.length} dibuat):*\n${poLines}\n\n` +
        `_Approve di halaman Purchase Orders._`;

      sendWhatsappMessage(message);
    }

    return NextResponse.json({
      transfer,
      shortfalls: shortfalls.map(s => ({ name: s.name, requested: s.requested, available: s.available, shortage: s.shortage })),
      autoPOs,
    }, { status: 201 });

  } catch (error: unknown) {
    const e = error as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
