import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        let setting = await prisma.storeSetting.findFirst();
        if (!setting) {
            // Create default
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
        const { storeName, address, phoneWa, instagram, website, printerAddress, logoUrl, taxRate } = body;
        
        const data: Record<string, unknown> = { storeName, address, phoneWa, instagram, website, printerAddress, logoUrl };
        if (taxRate !== undefined) data.taxRate = Number(taxRate);
        
        let setting = await prisma.storeSetting.findFirst();
        if (setting) {
            setting = await prisma.storeSetting.update({
                where: { id: setting.id },
                data
            });
        } else {
            setting = await prisma.storeSetting.create({
                data: data as any
            });
        }
        return NextResponse.json(setting);
    } catch (e: any) {
         return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
