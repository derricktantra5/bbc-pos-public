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
export async function sendViaOpenClaw(message: string, channel: WAChannel = "internal"): Promise<boolean> {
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
                "--json",
            ],
            { timeout: 15000 },
            (err, stdout) => {
                if (err) {
                    console.error(`[OpenClaw] WA send failed (${channel}):`, err.message);
                    resolve(false);
                    return;
                }
                try {
                    const result = JSON.parse(stdout);
                    resolve(result?.ok !== false);
                } catch {
                    resolve(true);
                }
            }
        );
    });
}
