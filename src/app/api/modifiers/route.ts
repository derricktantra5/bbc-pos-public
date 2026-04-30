export const dynamic = "force-dynamic";
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const modifiers = await prisma.modifier.findMany({
      where: { deletedAt: null },
      include: {
        options: {
          include: {
            inventoryItem: true
          }
        }
      },
      orderBy: { name: "asc" }
    });
    return NextResponse.json(modifiers);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, options } = body;

    const modifier = await prisma.modifier.create({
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

    return NextResponse.json(modifier, { status: 201 });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
