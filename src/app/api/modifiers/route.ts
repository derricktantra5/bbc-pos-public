import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const modifiers = await prisma.modifier.findMany({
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
    const { name, options, priceDelta } = body;

    const modifier = await prisma.modifier.create({
      data: { 
        name, 
        options: JSON.stringify(options), 
        priceDelta: Number(priceDelta) 
      }
    });

    return NextResponse.json(modifier, { status: 201 });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
