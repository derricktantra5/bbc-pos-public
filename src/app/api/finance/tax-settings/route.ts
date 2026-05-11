export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/finance/tax-settings — read current tax config
 * POST /api/finance/tax-settings — update tax config
 *
 * All taxes default OFF (rate 0). Toggle ON via UI when needed.
 */

export async function GET() {
    try {
        let setting = await prisma.storeSetting.findFirst();
        if (!setting) {
            setting = await prisma.storeSetting.create({
                data: { storeName: "BBC POS" },
            });
        }
        return NextResponse.json({
            ppn: { enabled: setting.ppnEnabled, rate: setting.ppnRate },
            pph: { enabled: setting.pphEnabled, rate: setting.pphRate },
            serviceCharge: { enabled: setting.serviceChargeEnabled, rate: setting.serviceChargeRate },
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { ppn, pph, serviceCharge } = body;

        const setting = await prisma.storeSetting.findFirst();
        if (!setting) {
            return NextResponse.json({ error: "StoreSetting not initialized" }, { status: 500 });
        }

        const updated = await prisma.storeSetting.update({
            where: { id: setting.id },
            data: {
                ...(ppn && { ppnEnabled: !!ppn.enabled, ppnRate: Math.max(0, Math.min(100, Number(ppn.rate) || 0)) }),
                ...(pph && { pphEnabled: !!pph.enabled, pphRate: Math.max(0, Math.min(100, Number(pph.rate) || 0)) }),
                ...(serviceCharge && { serviceChargeEnabled: !!serviceCharge.enabled, serviceChargeRate: Math.max(0, Math.min(100, Number(serviceCharge.rate) || 0)) }),
            },
        });

        return NextResponse.json({
            success: true,
            ppn: { enabled: updated.ppnEnabled, rate: updated.ppnRate },
            pph: { enabled: updated.pphEnabled, rate: updated.pphRate },
            serviceCharge: { enabled: updated.serviceChargeEnabled, rate: updated.serviceChargeRate },
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
