import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import memberDb from "@/lib/memberDb";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const raw = searchParams.get('phone') || searchParams.get('q') || '';

        // Normalize query to 62xxx so partial phone typing (e.g. "0812") matches DB format
        let query = raw;
        if (query.startsWith("+62")) query = "62" + query.slice(3);
        else if (query.startsWith("0")) query = "62" + query.slice(1);

        // Query bigbrewcoffee_members directly for live stamp data
        let extRows: any[] = [];
        if (query) {
            const [rows] = await memberDb.execute<any[]>(
                'SELECT phone, name, stamps FROM members WHERE phone LIKE ? OR name LIKE ? ORDER BY stamps DESC LIMIT 7',
                [`%${query}%`, `%${raw}%`]
            );
            extRows = rows;
        } else {
            // No query: top 7 by stamps
            const [rows] = await memberDb.execute<any[]>(
                'SELECT phone, name, stamps FROM members ORDER BY stamps DESC LIMIT 7'
            );
            extRows = rows;
        }

        // Ensure each result has a local member record (needed for transaction FK + walletBalance)
        const results = await Promise.all(extRows.map(async (ext) => {
            const liveStamps = ext.stamps || 0;
            let local = await prisma.member.findUnique({ where: { phone: ext.phone } });

            if (!local) {
                local = await prisma.member.create({
                    data: { name: ext.name, phone: ext.phone, cupCount: liveStamps },
                });
            } else if (local.cupCount !== liveStamps) {
                local = await prisma.member.update({
                    where: { id: local.id },
                    data: { cupCount: liveStamps },
                });
            }

            return {
                id: local.id,
                name: ext.name,
                phone: ext.phone,
                cupCount: liveStamps,
                walletBalance: local.walletBalance,
            };
        }));

        return NextResponse.json(results);
    } catch (error) {
        console.error("Error searching member:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
