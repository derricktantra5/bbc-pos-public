export async function sendWhatsappMessage(message: string, target?: string) {
  const token = process.env.FONNTE_TOKEN;
  const groupId = process.env.FONNTE_GROUP_ID; // Fallback or primary group

  const recipient = target || groupId;

  if (!token) {
    console.warn("FONNTE_TOKEN is not defined in environment variables. Message skipped.");
    return false;
  }

  if (!recipient) {
    console.warn("No WhatsApp target defined. Message skipped.");
    return false;
  }

  try {
    const response = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: {
        "Authorization": token,
      },
      body: new URLSearchParams({
        target: recipient,
        message: message,
      }),
    });

    const result = await response.json();
    if (result.status === true) {
      console.log(`[Fonnte] Successfully sent alert to ${recipient}`);
      return true;
    } else {
      console.error("[Fonnte] Error sending message:", result.reason || result);
      return false;
    }
  } catch (error) {
    console.error(`[Fonnte] Exception caught:`, error);
    return false;
  }
}
