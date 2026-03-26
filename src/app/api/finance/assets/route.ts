import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Return all ASSET + CASH coa with their running balances (matches dashboard calculation)
    const assetCoas = await prisma.chartOfAccount.findMany({
      where: { ledgerGroup: { in: ['ASSET', 'CASH'] } },
      orderBy: [{ ledgerGroup: 'asc' }, { code: 'asc' }],
    });

    const withBalances = await Promise.all(assetCoas.map(async (coa) => {
        // Debit increases Asset, Credit decreases Asset
        const lines = await prisma.journalLine.findMany({
            where: { coaId: coa.id }
        });

        const balance = lines.reduce((acc, line) => acc + (line.debit - line.credit), 0);

        return {
            ...coa,
            balance
        };
    }));

    return NextResponse.json(withBalances);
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

    // Ensure Equity Account exists
    let equityCoa = await prisma.chartOfAccount.findUnique({
        where: { code: 'EQ-01' }
    });

    if (!equityCoa) {
        equityCoa = await prisma.chartOfAccount.create({
            data: {
                code: 'EQ-01',
                name: 'Modal Awal (Initial Capital)',
                ledgerGroup: 'EQUITY'
            }
        });
    }

    // Create Double Entry Journal
    const entry = await prisma.journalEntry.create({
        data: {
            description,
            referenceId: "MODAL-AWAL-" + Date.now(),
            lines: {
                create: [
                    {
                        coaId: targetCoaId,
                        debit: Number(amount),
                        credit: 0
                    },
                    {
                        coaId: equityCoa.id,
                        debit: 0,
                        credit: Number(amount)
                    }
                ]
            }
        }
    });

    return NextResponse.json(entry, { status: 201 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
