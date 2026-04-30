/**
 * Epson TM-T82 Network Printer — LAN/IP
 * Prints cup sticker labels via Epson ePOS protocol (HTTP).
 * Epson TM-T82 has built-in web server on port 80/8008.
 */

export interface StickerData {
    itemName: string;
    modifiers: string[];
    orderId: string;
    time: string;
}

function getSavedIP(): string | null {
    return typeof window !== "undefined" ? localStorage.getItem("bbc_epson_printer_ip") : null;
}

export function saveEpsonIP(ip: string) {
    if (typeof window !== "undefined") localStorage.setItem("bbc_epson_printer_ip", ip);
}

/**
 * Print a cup sticker via Epson ePOS XML API
 * Epson TM-T82 with ePOS supports HTTP POST to /cgi-bin/epos/service.cgi
 */
export async function printSticker(data: StickerData, ip?: string): Promise<boolean> {
    const printerIP = ip || getSavedIP();
    if (!printerIP) {
        console.error("[Epson] No printer IP configured");
        return false;
    }

    // Build ePOS XML for sticker
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
  <s:Body>
    <epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">
      <text align="center" font="font_a" smooth="true"/>
      <text dw="true" dh="true">BBC&#10;</text>
      <text dw="false" dh="false"/>
      <text dw="true" dh="true">${escapeXml(data.itemName)}&#10;</text>
      <text dw="false" dh="false"/>
      ${data.modifiers.map(m => `<text>${escapeXml(m)}&#10;</text>`).join("")}
      <text>&#10;</text>
      <text>#${escapeXml(data.orderId)} ${escapeXml(data.time)}&#10;</text>
      <text>&#10;</text>
      <cut type="feed"/>
    </epos-print>
  </s:Body>
</s:Envelope>`;

    try {
        const url = `http://${printerIP}/cgi-bin/epos/service.cgi?devid=local_printer&timeout=10000`;
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "text/xml; charset=utf-8", "SOAPAction": "" },
            body: xml,
        });
        return res.ok;
    } catch (e) {
        console.error("[Epson] print error:", e);
        return false;
    }
}

/**
 * Print multiple stickers (one per drink item)
 */
export async function printStickers(items: StickerData[], ip?: string): Promise<number> {
    let printed = 0;
    for (const item of items) {
        const ok = await printSticker(item, ip);
        if (ok) printed++;
    }
    return printed;
}

export async function testEpsonPrint(ip?: string): Promise<boolean> {
    return printSticker({
        itemName: "TEST PRINT",
        modifiers: ["Printer OK!"],
        orderId: "000",
        time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    }, ip);
}

function escapeXml(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
