export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const locationId = searchParams.get("locationId");
  if (!locationId) return NextResponse.json(null);

  const draft = await prisma.opnameDraft.findUnique({ where: { locationId } });
  return NextResponse.json(draft);
}

export async function POST(req: Request) {
  const { locationId, data } = await req.json();
  if (!locationId || !data) return NextResponse.json({ error: "locationId and data required" }, { status: 400 });

  const draft = await prisma.opnameDraft.upsert({
    where: { locationId },
    update: { data },
    create: { locationId, data },
  });
  return NextResponse.json(draft);
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const locationId = searchParams.get("locationId");
  if (!locationId) return NextResponse.json({ error: "locationId required" }, { status: 400 });

  await prisma.opnameDraft.deleteMany({ where: { locationId } });
  return NextResponse.json({ ok: true });
}
