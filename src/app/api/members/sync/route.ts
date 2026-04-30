import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

// POST /api/members/sync — sync BBC membership from external API to local DB
export async function POST() {
    const BASE_URL = process.env.MEMBERSHIP_API_URL || "https://bigbrewcoffee.id";

    try {
        // Authenticate
        const authRes = await fetch(`${BASE_URL}/api/admin/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password: process.env.MEMBERSHIP_API_PASSWORD }),
        });

        if (!authRes.ok) {
            return NextResponse.json({ error: "Failed to authenticate with BBC membership API" }, { status: 502 });
        }

        const setCookie = authRes.headers.get("set-cookie");
        const match = setCookie?.match(/connect\.sid=([^;]+)/);
        if (!match) {
            return NextResponse.json({ error: "No session cookie from membership API" }, { status: 502 });
        }
        const sessionCookie = `connect.sid=${match[1]}`;

        // Fetch all members from external API
        const membersRes = await fetch(`${BASE_URL}/api/admin/members`, {
            headers: { Cookie: sessionCookie }
        });

        if (!membersRes.ok) {
            return NextResponse.json({ error: "Failed to fetch members from BBC membership API" }, { status: 502 });
        }

        const externalMembers: any[] = await membersRes.json();
        if (!Array.isArray(externalMembers)) {
            return NextResponse.json({ error: "Invalid response from BBC membership API" }, { status: 502 });
        }

        let synced = 0;
        let created = 0;
        let updated = 0;

        for (const ext of externalMembers) {
            const rawPhone = String(ext.phone || ext.phoneNumber || "").trim();
            const name = String(ext.name || ext.fullName || "Unknown").trim();
            const cupCount = Number(ext.stamps || ext.cupCount || ext.drinks || 0);

            if (!rawPhone) continue;

            // Normalize to 62xxx format (DB standard)
            let phone = rawPhone;
            if (phone.startsWith("+62")) phone = "62" + phone.slice(3);
            else if (phone.startsWith("0")) phone = "62" + phone.slice(1);

            synced++;
            const existing = await prisma.member.findFirst({ where: { phone } });

            if (existing) {
                // Update if cup count changed
                if (existing.cupCount !== cupCount || existing.name !== name) {
                    await prisma.member.update({
                        where: { id: existing.id },
                        data: { name, cupCount }
                    });
                    updated++;
                }
            } else {
                // Create new member
                await prisma.member.create({
                    data: { name, phone, cupCount }
                });
                created++;
            }
        }

        return NextResponse.json({
            success: true,
            total: synced,
            created,
            updated,
            message: `Sync complete. ${created} new, ${updated} updated out of ${synced} members.`
        });
    } catch (error: any) {
        console.error("[Sync] Error:", error);
        return NextResponse.json({ error: error.message || "Sync failed" }, { status: 500 });
    }
}
