export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { sendWhatsappMessage } from "@/lib/fonnte";

/**
 * POST /api/reminders/barista
 * Body: { type: "pagi" | "siang" | "malam" }
 *
 * Designed for cron: sends a time-of-day reminder to the barista WA group
 * to prompt routine input (foam prep, terima barang, opname, etc).
 */

const REMINDERS: Record<string, string> = {
    pagi:
        "🌅 *PAGI — CHECKLIST BARISTA*\n\n" +
        "Sebelum buka & saat opening:\n" +
        "• Clock-in selfie (mobile/attendance)\n" +
        "• Cek delivery / barang dateng → input *Mobile Tools → Terima Barang*\n" +
        "• Mulai bikin foam → catat di *Mobile Tools → Batch* tiap selesai produksi\n" +
        "• Cek stock chiller, freezer, gula, biji kopi sebelum operasional dimulai\n\n" +
        "_Reminder otomatis. Jangan lupa input ya 🙏_",

    siang:
        "☀️ *SIANG — REMINDER MID-SHIFT*\n\n" +
        "Sambil shift jalan:\n" +
        "• Foam habis? Bikin batch baru → catat di *Mobile Tools → Batch*\n" +
        "• Ada barang dateng walk-in? → *Mobile Tools → Terima Barang*\n" +
        "• Cek list pastry hari ini, kalo display kosong restock dari freezer\n\n" +
        "_Reminder otomatis 12:30 WIB_",

    malam:
        "🌙 *MALAM — PRE-CLOSING*\n\n" +
        "Sebelum tutup:\n" +
        "• Bikin batch foam terakhir kalau ada produksi → catat di *Mobile Tools → Batch*\n" +
        "• Receive barang dateng terakhir kalau ada\n" +
        "• 🔴 *STOCK OPNAME* — *WAJIB* sebelum tutup (mobile/opname)\n" +
        "• Clock-out\n\n" +
        "_Reminder otomatis. Opname jangan di-skip ya — kalau skip, sales tidak ke-deduct dengan benar besok pagi 🙏_",
};

export async function POST(req: Request) {
    try {
        const { type } = await req.json();
        if (!type || !REMINDERS[type]) {
            return NextResponse.json({ error: "type must be pagi|siang|malam" }, { status: 400 });
        }

        const ok = await sendWhatsappMessage(REMINDERS[type], undefined, "barista");
        if (!ok) return NextResponse.json({ error: "WA send failed" }, { status: 500 });

        return NextResponse.json({ success: true, type, sentAt: new Date().toISOString() });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
