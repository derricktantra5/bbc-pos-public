import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const body = await req.json();
    const { name, options } = body;

    // Delete existing options completely and recreate them
    await prisma.modifierOption.deleteMany({
        where: { modifierId: id }
    });

    const modifier = await prisma.modifier.update({
      where: { id },
      data: { 
        name, 
        options: {
            create: options.map((opt: any) => ({
                name: typeof opt === 'string' ? opt : opt.name,
                priceDelta: typeof opt === 'string' ? 0 : Number(opt.priceDelta) || 0,
                grabPriceDelta: typeof opt === 'string' ? null : (opt.grabPriceDelta !== undefined && opt.grabPriceDelta !== null ? Number(opt.grabPriceDelta) : null),
                gojekPriceDelta: typeof opt === 'string' ? null : (opt.gojekPriceDelta !== undefined && opt.gojekPriceDelta !== null ? Number(opt.gojekPriceDelta) : null),
                inventoryItemId: typeof opt === 'string' ? null : (opt.inventoryItemId || null)
            }))
        }
      },
      include: {
        options: true
      }
    });

    return NextResponse.json(modifier);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    await prisma.modifier.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
