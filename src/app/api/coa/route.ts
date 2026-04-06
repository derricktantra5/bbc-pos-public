export const dynamic = "force-dynamic";
import { NextResponse } from 'next/server';
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const coaList = await prisma.chartOfAccount.findMany({
      where: { deletedAt: null },
      orderBy: [
        { ledgerGroup: 'asc' },
        { code: 'asc' }
      ]
    });
    return NextResponse.json(coaList);
  } catch (error) {
    console.error('Failed to fetch COA:', error);
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { code, name, ledgerGroup, isActive } = body;

    // Optional: Validation could be added here
    if (!code || !name || !ledgerGroup) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const coa = await prisma.chartOfAccount.create({
      data: {
        code,
        name,
        ledgerGroup,
        isActive: isActive ?? true
      }
    });

    return NextResponse.json(coa, { status: 201 });
  } catch (error) {
    console.error('Failed to create COA:', error);
    return NextResponse.json({ error: 'Failed to create' }, { status: 500 });
  }
}
