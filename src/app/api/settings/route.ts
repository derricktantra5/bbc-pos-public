export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        let setting = await prisma.storeSetting.findFirst();
        if (!setting) {
            setting = await prisma.storeSetting.create({
                data: {
                    storeName: "BBC Micro-ERP",
                    address: "",
                    phoneWa: "",
                    instagram: "",
                    website: "",
                    printerAddress: "",
                    logoUrl: ""
                }
            });
        }
        return NextResponse.json(setting);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { storeName, address, phoneWa, instagram, website, printerAddress, logoUrl, taxRate, baristaDiscountRate, fonnteToken, fonnteGroupId, posPin } = body;

        const data: Record<string, unknown> = { storeName, address, phoneWa, instagram, website, printerAddress, logoUrl };
        if (taxRate !== undefined) data.taxRate = Number(taxRate);
        if (baristaDiscountRate !== undefined) data.baristaDiscountRate = Number(baristaDiscountRate);
        if (fonnteToken !== undefined) data.fonnteToken = fonnteToken || null;
        if (fonnteGroupId !== undefined) data.fonnteGroupId = fonnteGroupId || null;
        if (posPin !== undefined) data.posPin = posPin;

        let setting = await prisma.storeSetting.findFirst();
        if (setting) {
            setting = await prisma.storeSetting.update({ where: { id: setting.id }, data });
        } else {
            setting = await prisma.storeSetting.create({ data: data as any });
        }
        return NextResponse.json(setting);
    } catch (e: any) {
         return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function PUT(request: Request) {
    // Fonnte test message endpoint
    try {
        const body = await request.json();
        const { action } = body;
        if (action === "test-fonnte") {
            const { sendWhatsappMessage } = await import("@/lib/fonnte");
            const success = await sendWhatsappMessage("✅ BBC POS Fonnte Test: Connection successful! WhatsApp notifications are working.");
            return NextResponse.json({ success });
        }
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
