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

    // 2. Inventory on-hand valuation (qty × averageCost)
    const stocks = await prisma.stock.findMany({
      where: {
        inventoryItem: { type: { in: ['INGREDIENT', 'SEMI_FINISHED'] } },
      },
      include: {
        inventoryItem: { select: { name: true, averageCost: true, unitsPerPkg: true } },
        location: { select: { type: true } },
      },
    });

    const cafeValue = stocks
      .filter(s => s.location.type === 'CAFE')
      .reduce((sum, s) => sum + s.quantity * s.inventoryItem.averageCost * s.inventoryItem.unitsPerPkg, 0);

    const warehouseValue = stocks
      .filter(s => s.location.type === 'WAREHOUSE')
      .reduce((sum, s) => sum + s.quantity * s.inventoryItem.averageCost * s.inventoryItem.unitsPerPkg, 0);

    // Items excluded because avgCost = 0
    const excludedNames = stocks
      .filter(s => s.inventoryItem.averageCost === 0 && s.quantity > 0)
      .map(s => s.inventoryItem.name);
    const excludedItems = excludedNames.filter((name, i) => excludedNames.indexOf(name) === i);

    return NextResponse.json({
      coas,
      inventory: {
        cafe: Math.round(cafeValue),
        warehouse: Math.round(warehouseValue),
        total: Math.round(cafeValue + warehouseValue),
        excludedItems,          // avg cost = 0, not counted
        pendingCountItems: PENDING_COUNT_ITEMS, // stock count not yet confirmed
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
