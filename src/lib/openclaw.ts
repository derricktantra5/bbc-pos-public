import { execFile } from "child_process";

const OPENCLAW_WA_GROUP = process.env.OPENCLAW_WA_GROUP || "";

/**
 * Send a plain WhatsApp message to the configured group via the local OpenClaw CLI.
 * Uses `openclaw message send --channel whatsapp` — direct send, no Claude processing.
 * Only works on the VPS where openclaw is installed. Falls back gracefully if unavailable.
 */
export async function sendViaOpenClaw(message: string): Promise<boolean> {
    if (!OPENCLAW_WA_GROUP) return false;

    return new Promise((resolve) => {
        execFile(
            "openclaw",
            [
                "message", "send",
                "--channel", "whatsapp",
                "--target", OPENCLAW_WA_GROUP,
                "--message", message,
                "--json",
            ],
            { timeout: 15000 },
            (err, stdout) => {
                if (err) {
                    console.error("[OpenClaw] WA send failed:", err.message);
                    resolve(false);
                    return;
                }
                try {
                    const result = JSON.parse(stdout);
                    resolve(result?.ok !== false);
                } catch {
                    // Non-JSON output — assume success if no error
                    resolve(true);
                }
            }
        );
    });
}
