import { prisma } from "@/lib/prisma";
import { sendViaOpenClaw, type WAChannel } from "@/lib/openclaw";

export async function sendWhatsappMessage(message: string, target?: string, channel?: WAChannel): Promise<boolean> {
    // Prefer OpenClaw for known WA groups
    // No explicit target = use provided channel (default: internal)
    // Target matches an OpenClaw WA env var = resolve the correct channel
    let ocChannel: WAChannel | undefined;
    if (!target) {
        ocChannel = channel || "internal";
    } else if (target === process.env.OPENCLAW_WA_BARISTA) {
        ocChannel = "barista";
    } else if (target === process.env.OPENCLAW_WA_INVENTORY) {
        ocChannel = "inventory";
    } else if (target === process.env.OPENCLAW_WA_GROUP) {
        ocChannel = "internal";
    }

    if (ocChannel) {
        const ok = await sendViaOpenClaw(message, ocChannel);
        if (ok) return true;
        console.warn("[WA] OpenClaw failed, falling back to Fonnte");
    }

    // First try env vars, then fall back to DB
    let token = process.env.FONNTE_TOKEN;
    let groupId = process.env.FONNTE_GROUP_ID;

    if (!token || !groupId) {
        try {
            const setting = await prisma.storeSetting.findFirst({
                select: { fonnteToken: true, fonnteGroupId: true }
            });
            if (setting?.fonnteToken) token = setting.fonnteToken;
            if (setting?.fonnteGroupId) groupId = setting.fonnteGroupId;
        } catch {
            // DB lookup failed — continue with env vars only
        }
    }

    const recipient = target || groupId;

    if (!token) {
        console.warn("[Fonnte] Token not configured. Message skipped.");
        return false;
    }

    if (!recipient) {
        console.warn("[Fonnte] No target/group configured. Message skipped.");
        return false;
    }

    try {
        const response = await fetch("https://api.fonnte.com/send", {
            method: "POST",
            headers: { "Authorization": token },
            body: new URLSearchParams({ target: recipient, message }),
        });

        const result = await response.json();
        if (result.status === true) {
            console.log(`[Fonnte] Sent to ${recipient}`);
            return true;
        } else {
            console.error("[Fonnte] Error:", result.reason || result);
            return false;
        }
    } catch (error) {
        console.error("[Fonnte] Exception:", error);
        return false;
    }
}
