import { NextResponse } from 'next/server';
import { prisma } from "@/lib/prisma";

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const body = await req.json();
    const { code, name, ledgerGroup, isActive } = body;

    const coa = await prisma.chartOfAccount.update({
      where: { id },
      data: {
        code,
        name,
        ledgerGroup,
        isActive
      }
    });

    return NextResponse.json(coa);
  } catch (error) {
    console.error('Failed to update COA:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    await prisma.chartOfAccount.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete COA:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
