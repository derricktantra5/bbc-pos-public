export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage } from "@/lib/fonnte";

/**
 * GET  /api/reports/daily-direct-receives?date=YYYY-MM-DD
 *      Returns JSON of today's (or specified date's) direct receives.
 *
 * POST /api/reports/daily-direct-receives
 *      Triggers WA send to internal group with formatted summary.
 *      Designed for cron — fires every night.
 */

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

function dayBoundsJakarta(dateStr?: string) {
    let y: number, m: number, d: number;
    if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        [y, m, d] = dateStr.split("-").map(Number);
    } else {
        const nowJak = new Date(Date.now() + JAKARTA_OFFSET_MS);
        y = nowJak.getUTCFullYear(); m = nowJak.getUTCMonth() + 1; d = nowJak.getUTCDate();
    }
    const start = new Date(Date.UTC(y, m - 1, d) - JAKARTA_OFFSET_MS);
    const end = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
    return { start, end, label: `${String(d).padStart(2, "0")}-${String(m).padStart(2, "0")}-${y}` };
}

async function getDirectReceives(date?: string) {
    const { start, end, label } = dayBoundsJakarta(date);

    const pos = await prisma.purchaseOrder.findMany({
        where: {
            source: "direct_receive",
            deletedAt: null,
            date: { gte: start, lte: end },
        },
        orderBy: { date: "asc" },
        include: {
            supplier: { select: { name: true } },
            location: { select: { name: true, type: true } },
            items: { include: { inventoryItem: { select: { name: true, purchaseUnit: true, unit: true } } } },
            receipts: { select: { invoiceNumber: true } },
        },
    });

    const totalAmount = pos.reduce((s, p) => s + p.totalAmount, 0);
    const totalLines = pos.reduce((s, p) => s + p.items.length, 0);

    return { pos, totalAmount, totalLines, label, start, end };
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const date = searchParams.get("date") || undefined;
        const data = await getDirectReceives(date);
        return NextResponse.json(data);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const date = body.date || undefined;
        const { pos, totalAmount, totalLines, label } = await getDirectReceives(date);

        if (pos.length === 0) {
            const msg = `📦 *DIRECT RECEIVE — ${label}*\n\nNihil hari ini ✓\n\n_Tidak ada penerimaan barang custom hari ini._`;
            const ok = await sendWhatsappMessage(msg, undefined, "internal");
            return NextResponse.json({ success: true, sent: ok, count: 0 });
        }

        let body_msg = `📦 *DIRECT RECEIVE — ${label}*\n`;
        body_msg += `${pos.length} delivery · ${totalLines} item · Total *Rp ${Math.round(totalAmount).toLocaleString("id-ID")}*\n`;
        body_msg += `\n⚠️ Default semua di-record sbg keluar dari *BCA*. Verifikasi & reklasifikasi via /finance/journal kalau bayar pakai Mandiri / Cash / Hutang / Pribadi.\n\n`;

        for (const po of pos) {
            const supplier = po.supplier?.name || po.legacySupplier || "—";
            const time = po.date.toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
            const inv = po.receipts[0]?.invoiceNumber ? ` · 📄 ${po.receipts[0].invoiceNumber}` : "";
            body_msg += `*${time}* ${supplier} → ${po.location.name}${inv}\n`;
            for (const it of po.items) {
                const unit = it.inventoryItem.purchaseUnit || it.inventoryItem.unit;
                body_msg += `  • ${it.inventoryItem.name} × ${it.quantityReceived} ${unit} @ Rp ${Math.round(it.unitPrice).toLocaleString("id-ID")} = Rp ${Math.round(it.quantityReceived * it.unitPrice).toLocaleString("id-ID")}\n`;
            }
            body_msg += `  *Subtotal: Rp ${Math.round(po.totalAmount).toLocaleString("id-ID")}*\n\n`;
        }

        body_msg += `\n_Auto-summary 23:00 WIB. Detail: pos.bigbrewcoffee.id/inventory/direct-receives_`;

        const ok = await sendWhatsappMessage(body_msg, undefined, "internal");
        return NextResponse.json({ success: true, sent: ok, count: pos.length, totalAmount, label });
    } catch (error: any) {
        console.error("[Daily Direct Receive Summary]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
