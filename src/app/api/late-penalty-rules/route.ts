export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const rules = await prisma.latePenaltyRule.findMany({
            orderBy: { minMinutes: "asc" },
        });
        return NextResponse.json(rules);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { minMinutes, maxMinutes, penaltyAmount } = body;

        if (minMinutes === undefined || penaltyAmount === undefined) {
            return NextResponse.json({ error: "minMinutes and penaltyAmount are required" }, { status: 400 });
        }

        const rule = await prisma.latePenaltyRule.create({
            data: {
                minMinutes: Number(minMinutes),
                maxMinutes: maxMinutes != null ? Number(maxMinutes) : null,
                penaltyAmount: Number(penaltyAmount),
            },
        });
        return NextResponse.json(rule, { status: 201 });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
