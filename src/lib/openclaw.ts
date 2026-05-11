import { execFile } from "child_process";

// WA Group routing
const WA_GROUPS = {
    internal: process.env.OPENCLAW_WA_GROUP || "",                    // Internal/owner group
    inventory: process.env.OPENCLAW_WA_INVENTORY || "",               // Inventory/supply chain group
    barista: process.env.OPENCLAW_WA_BARISTA || "",                   // Barista group
};

export type WAChannel = "internal" | "inventory" | "barista";

/**
 * Send a plain WhatsApp message via the local OpenClaw CLI.
 * @param message - Message text
 * @param channel - Target group: "internal" (default), "inventory", "barista"
 */
function attemptOpenClawSend(target: string, message: string): Promise<{ ok: boolean; err?: string }> {
    return new Promise((resolve) => {
        execFile(
            "openclaw",
            [
                "message", "send",
                "--channel", "whatsapp",
                "--target", target,
                "--message", message,
                "--json",
            ],
            { timeout: 15000, maxBuffer: 5 * 1024 * 1024 },
            (err, stdout, stderr) => {
                if (err) {
                    const detail = `code=${(err as any).code ?? "?"} signal=${(err as any).signal ?? "?"} stderr=${(stderr || "").substring(0, 500)} stdout=${(stdout || "").substring(0, 300)}`;
                    resolve({ ok: false, err: detail });
                    return;
                }
                try {
                    const result = JSON.parse(stdout);
                    resolve({ ok: result?.ok !== false });
                } catch {
                    resolve({ ok: true });
                }
            }
        );
    });
}

export async function sendViaOpenClaw(message: string, channel: WAChannel = "internal"): Promise<boolean> {
    const target = WA_GROUPS[channel] || WA_GROUPS.internal;
    if (!target) return false;

    // Retry once on failure (2s backoff). Most CLI errors are transient.
    const first = await attemptOpenClawSend(target, message);
    if (first.ok) return true;
    console.error(`[OpenClaw] WA send attempt 1 failed (${channel}): ${first.err}`);

    await new Promise(r => setTimeout(r, 2000));
    const second = await attemptOpenClawSend(target, message);
    if (second.ok) {
        console.warn(`[OpenClaw] WA send attempt 2 succeeded (${channel}) after retry`);
        return true;
    }
    console.error(`[OpenClaw] WA send attempt 2 failed (${channel}): ${second.err}`);
    return false;
}

/**
 * Send a WhatsApp media message (image) via the local OpenClaw CLI.
 * @param message - Caption text
 * @param mediaPath - Absolute path to local media file
 * @param channel - Target group: "internal" (default), "inventory", "barista"
 */
export async function sendViaOpenClawMedia(message: string, mediaPath: string, channel: WAChannel = "internal"): Promise<boolean> {
    const target = WA_GROUPS[channel] || WA_GROUPS.internal;
    if (!target) return false;

    return new Promise((resolve) => {
        execFile(
            "openclaw",
            [
                "message", "send",
                "--channel", "whatsapp",
                "--target", target,
                "--message", message,
                "--media", mediaPath,
                "--json",
            ],
            { timeout: 30000 },
            (err, stdout) => {
                if (err) {
                    console.error(`[OpenClaw] WA media send failed (${channel}):`, err.message);
                    resolve(false);
                    return;
                }
                try {
                    const result = JSON.parse(stdout);
                    console.log(`[OpenClaw] WA media send result (${channel}):`, result?.ok);
                    resolve(result?.ok !== false);
                } catch {
                    console.log(`[OpenClaw] WA media send raw output (${channel}):`, stdout.slice(0, 200));
                    resolve(true);
                }
            }
        );
    });
}
