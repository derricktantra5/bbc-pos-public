export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { addStampsToMembership, getMembershipRewards } from "@/lib/membershipApi";

// GET /api/members/membership?phone=xxx — fetch unclaimed rewards
export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const phone = searchParams.get("phone");

    if (!phone) {
        return NextResponse.json({ error: "phone is required" }, { status: 400 });
    }

    const result = await getMembershipRewards(phone);
    return NextResponse.json(result);
}

// POST /api/members/membership — add stamps to live membership
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { phone, drinks } = body;

        if (!phone || typeof drinks !== "number" || drinks <= 0) {
            return NextResponse.json({ error: "phone and drinks (positive number) are required" }, { status: 400 });
        }

        const success = await addStampsToMembership(phone, drinks);
        if (success) {
            return NextResponse.json({ ok: true });
        }
        return NextResponse.json({ error: "Failed to add stamps" }, { status: 502 });
    } catch (error) {
        console.error("[MembershipProxy] POST error:", error);
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}
