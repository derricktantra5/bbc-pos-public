export const dynamic = "force-dynamic";
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Items still being counted — stock not yet confirmed
const PENDING_COUNT_ITEMS = ['Rich Milk', 'DRIPP Pistachio', 'DRIPP Hazelnut', 'Monin - Tiramisu'];

export async function GET() {
  try {
    // 1. COA balances (existing)
    const assetCoas = await prisma.chartOfAccount.findMany({
      where: { ledgerGroup: { in: ['ASSET', 'CASH'] } },
      orderBy: [{ ledgerGroup: 'asc' }, { code: 'asc' }],
    });

    const coas = await Promise.all(assetCoas.map(async (coa) => {
      const lines = await prisma.journalLine.findMany({ where: { coaId: coa.id } });
      const balance = lines.reduce((acc, line) => acc + (line.debit - line.credit), 0);
      return { ...coa, balance };
    }));

    // 2. Inventory on-hand valuation (qty × averageCost × unitsPerPkg)
    const stocks = await prisma.stock.findMany({
      where: { inventoryItem: { type: { in: ['INGREDIENT', 'SEMI_FINISHED'] } } },
      include: {
        inventoryItem: { select: { name: true, unit: true, averageCost: true, unitsPerPkg: true } },
        location: { select: { type: true } },
      },
    });

    // Group by item, sum cafe + warehouse
    const itemMap: Record<string, { name: string; unit: string; cafeQty: number; whQty: number; avgCost: number; unitsPerPkg: number }> = {};
    for (const s of stocks) {
      const key = s.inventoryItem.name;
      if (!itemMap[key]) {
        itemMap[key] = { name: key, unit: s.inventoryItem.unit, cafeQty: 0, whQty: 0, avgCost: s.inventoryItem.averageCost, unitsPerPkg: s.inventoryItem.unitsPerPkg };
      }
      if (s.location.type === 'CAFE')      itemMap[key].cafeQty += s.quantity;
      if (s.location.type === 'WAREHOUSE') itemMap[key].whQty   += s.quantity;
    }

    const itemList = Object.values(itemMap)
      .map(i => {
        const totalQty = i.cafeQty + i.whQty;
        const value    = Math.round(totalQty * i.avgCost * i.unitsPerPkg);
        return { name: i.name, unit: i.unit, cafeQty: i.cafeQty, whQty: i.whQty, totalQty, value };
      })
      .filter(i => i.totalQty > 0)
      .sort((a, b) => b.value - a.value);

    const total = itemList.reduce((sum, i) => sum + i.value, 0);

    const excludedNames = stocks
      .filter(s => s.inventoryItem.averageCost === 0 && s.quantity > 0)
      .map(s => s.inventoryItem.name);
    const excludedItems = excludedNames.filter((n, i) => excludedNames.indexOf(n) === i);

    return NextResponse.json({
      coas,
      inventory: {
        total,
        items: itemList,
        excludedItems,
        pendingCountItems: PENDING_COUNT_ITEMS,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { amount, targetCoaId, description } = await req.json();

    if (!amount || !targetCoaId || !description) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    let equityCoa = await prisma.chartOfAccount.findUnique({ where: { code: 'EQ-01' } });
    if (!equityCoa) {
      equityCoa = await prisma.chartOfAccount.create({
        data: {
          code: 'EQ-01',
          name: 'Modal Awal (Initial Capital)',
          ledgerGroup: 'EQUITY',
        },
      });
    }

    const entry = await prisma.journalEntry.create({
      data: {
        description,
        referenceId: "MODAL-AWAL-" + Date.now(),
        lines: {
          create: [
            { coaId: targetCoaId, debit: Number(amount), credit: 0 },
            { coaId: equityCoa.id, debit: 0, credit: Number(amount) },
          ],
        },
      },
    });

    return NextResponse.json(entry, { status: 201 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
