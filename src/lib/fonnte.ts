import { prisma } from "@/lib/prisma";
import { sendViaOpenClaw, sendViaOpenClawMedia, type WAChannel } from "@/lib/openclaw";
import { writeFile, unlink } from "fs/promises";
import { randomBytes } from "crypto";
import { join } from "path";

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

export async function sendWhatsappMedia(message: string, mediaBase64: string, channel?: WAChannel): Promise<boolean> {
    const match = mediaBase64.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
        console.warn("[WA] sendWhatsappMedia: invalid base64 data URI");
        return false;
    }
    const mime = match[1];
    const buffer = Buffer.from(match[2], "base64");
    const ext = mime.split("/")[1] || "bin";
    const tmpPath = join("/tmp", `wa-media-${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`);

    try {
        await writeFile(tmpPath, buffer);
        console.log(`[WA] Media temp file written: ${tmpPath} (${buffer.length} bytes)`);
        const ok = await sendViaOpenClawMedia(message, tmpPath, channel || "internal");
        if (!ok) {
            console.warn("[WA] OpenClaw media send failed; not falling back (Fonnte image sending is unreliable)");
        } else {
            console.log(`[WA] Media sent successfully via OpenClaw (${channel || "internal"})`);
        }
        return ok;
    } catch (error) {
        console.error("[WA] sendWhatsappMedia exception:", error);
        return false;
    } finally {
        await unlink(tmpPath).catch(() => {});
    }
}
