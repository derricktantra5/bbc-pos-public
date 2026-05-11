export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function calculateDepreciation(acquiredAt: Date, lifeYears: number, cost: number, salvage: number) {
    const monthsTotal = lifeYears * 12;
    const monthlyDep = (cost - salvage) / monthsTotal;
    const now = new Date();
    let monthsElapsed =
        (now.getFullYear() - acquiredAt.getFullYear()) * 12 +
        (now.getMonth() - acquiredAt.getMonth());
    if (monthsElapsed < 0) monthsElapsed = 0;
    if (monthsElapsed > monthsTotal) monthsElapsed = monthsTotal;
    const accumulatedDep = monthlyDep * monthsElapsed;
    const netBookValue = cost - accumulatedDep;
    return { monthsElapsed, monthsTotal, monthlyDep, accumulatedDep, netBookValue };
}

export async function GET() {
    try {
        const assets = await prisma.fixedAsset.findMany({
            where: { deletedAt: null },
            orderBy: [{ category: "asc" }, { acquisitionCost: "desc" }],
        });
        const enriched = assets.map(a => {
            const dep = calculateDepreciation(a.acquiredAt, a.usefulLifeYears, a.acquisitionCost, a.salvageValue);
            return {
                ...a,
                ...dep,
            };
        });
        const totals = enriched.reduce(
            (acc, a) => {
                acc.cost += a.acquisitionCost;
                acc.accumulated += a.accumulatedDep;
                acc.nbv += a.netBookValue;
                acc.monthly += a.monthlyDep;
                return acc;
            },
            { cost: 0, accumulated: 0, nbv: 0, monthly: 0 }
        );
        return NextResponse.json({ assets: enriched, totals });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { name, quantity, acquisitionCost, salvageValue, usefulLifeYears, acquiredAt, category, notes } = body;
        if (!name || !acquisitionCost || !usefulLifeYears || !acquiredAt) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }
        const asset = await prisma.fixedAsset.create({
            data: {
                name,
                quantity: quantity || 1,
                acquisitionCost: Number(acquisitionCost),
                salvageValue: Number(salvageValue || 0),
                usefulLifeYears: Number(usefulLifeYears),
                acquiredAt: new Date(acquiredAt),
                category: category || null,
                notes: notes || null,
            },
        });
        return NextResponse.json(asset, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");
        if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
        await prisma.fixedAsset.update({ where: { id }, data: { deletedAt: new Date() } });
        return NextResponse.json({ ok: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
