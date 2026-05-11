export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * DELETE /api/finance/reconcile-bank/clear?cashCoa=CASH-01
 * Wipes statement entries for given cash COA. Use before re-uploading.
 */
export async function DELETE(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const cashCoa = searchParams.get("cashCoa");
        if (!cashCoa) return NextResponse.json({ error: "cashCoa required" }, { status: 400 });

        const result = await prisma.bankStatementEntry.deleteMany({ where: { cashCoaCode: cashCoa } });
        return NextResponse.json({ success: true, deleted: result.count });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
