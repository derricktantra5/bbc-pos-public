/**
 * Bluetooth ESC/POS Thermal Printer — RPP02N
 * Uses capacitor-thermal-printer plugin for Capacitor Android builds.
 * Falls back to window.print() in browser.
 */

let ThermalPrinter: any = null;
let isCapacitor = false;

async function loadPlugin() {
    if (ThermalPrinter) return;
    try {
        if (typeof window !== "undefined" && (window as any).Capacitor) {
            const mod = await import("capacitor-thermal-printer");
            ThermalPrinter = mod.CapacitorThermalPrinter;
            isCapacitor = true;
        }
    } catch {
        console.log("[Printer] Not in Capacitor environment");
    }
}

export interface ReceiptData {
    storeName: string;
    storeAddress?: string;
    storePhone?: string;
    storeInstagram?: string;
    date: string;
    transactionId: string;
    cashierName?: string;
    items: { name: string; qty: number; price: number; modifiers?: string }[];
    subtotal: number;
    discountAmount?: number;
    total: number;
    paymentMethod: string;
}

export interface CheckerData {
    transactionId: string;
    time: string;
    items: { name: string; qty: number; modifiers?: string }[];
}

function getSavedAddress(): string | null {
    return typeof window !== "undefined" ? localStorage.getItem("bbc_bt_printer_address") : null;
}

function saveAddress(address: string) {
    if (typeof window !== "undefined") localStorage.setItem("bbc_bt_printer_address", address);
}

export async function listPairedDevices(): Promise<{ name: string; address: string }[]> {
    await loadPlugin();
    if (!isCapacitor || !ThermalPrinter) return [];
    try {
        const result = await ThermalPrinter.listPairedDevices();
        return (result?.devices || []).map((d: any) => ({ name: d.name || d.address, address: d.address }));
    } catch { return []; }
}

export async function connectPrinter(address?: string): Promise<boolean> {
    await loadPlugin();
    if (!isCapacitor || !ThermalPrinter) return false;
    const addr = address || getSavedAddress();
    if (!addr) return false;
    try {
        await ThermalPrinter.connect({ address: addr });
        saveAddress(addr);
        return true;
    } catch { return false; }
}

export async function disconnectPrinter(): Promise<void> {
    if (!isCapacitor || !ThermalPrinter) return;
    try { await ThermalPrinter.disconnect(); } catch {}
}

export async function checkConnected(): Promise<boolean> {
    if (!isCapacitor || !ThermalPrinter) return false;
    try { return (await ThermalPrinter.isConnected())?.connected || false; } catch { return false; }
}

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

export async function printReceipt(data: ReceiptData): Promise<boolean> {
    await loadPlugin();
    if (!isCapacitor || !ThermalPrinter) {
        if (typeof window !== "undefined") window.print();
        return true;
    }
    try {
        if (!(await checkConnected()) && !(await connectPrinter())) throw new Error("Not connected");
        const L = "================================";
        await ThermalPrinter.initialize();
        await ThermalPrinter.align({ align: "center" });
        await ThermalPrinter.bold({ bold: true });
        await ThermalPrinter.size({ width: 2, height: 2 });
        await ThermalPrinter.text({ text: data.storeName });
        await ThermalPrinter.size({ width: 1, height: 1 });
        await ThermalPrinter.bold({ bold: false });
        if (data.storeAddress) await ThermalPrinter.text({ text: data.storeAddress });
        if (data.storePhone) await ThermalPrinter.text({ text: data.storePhone });
        await ThermalPrinter.text({ text: "" });
        await ThermalPrinter.align({ align: "left" });
        await ThermalPrinter.text({ text: L });
        await ThermalPrinter.text({ text: `${data.date}    #${data.transactionId.slice(-6)}` });
        if (data.cashierName) await ThermalPrinter.text({ text: `Kasir: ${data.cashierName}` });
        await ThermalPrinter.text({ text: L });
        for (const item of data.items) {
            await ThermalPrinter.text({ text: `${item.name} x${item.qty}` });
            await ThermalPrinter.align({ align: "right" });
            await ThermalPrinter.text({ text: rp(item.qty * item.price) });
            await ThermalPrinter.align({ align: "left" });
            if (item.modifiers) await ThermalPrinter.text({ text: `  + ${item.modifiers}` });
        }
        await ThermalPrinter.text({ text: L });
        await ThermalPrinter.text({ text: `Subtotal          ${rp(data.subtotal)}` });
        if (data.discountAmount && data.discountAmount > 0) await ThermalPrinter.text({ text: `Diskon           -${rp(data.discountAmount)}` });
        await ThermalPrinter.bold({ bold: true });
        await ThermalPrinter.size({ width: 2, height: 1 });
        await ThermalPrinter.text({ text: `TOTAL  ${rp(data.total)}` });
        await ThermalPrinter.size({ width: 1, height: 1 });
        await ThermalPrinter.bold({ bold: false });
        await ThermalPrinter.text({ text: `Bayar: ${data.paymentMethod}` });
        await ThermalPrinter.text({ text: L });
        await ThermalPrinter.align({ align: "center" });
        await ThermalPrinter.text({ text: "Terima Kasih!" });
        if (data.storeInstagram) await ThermalPrinter.text({ text: data.storeInstagram });
        await ThermalPrinter.text({ text: "" });
        await ThermalPrinter.text({ text: "" });
        await ThermalPrinter.cut();
        return true;
    } catch (e) { console.error("[Printer] receipt error:", e); return false; }
}

export async function printChecker(data: CheckerData): Promise<boolean> {
    await loadPlugin();
    if (!isCapacitor || !ThermalPrinter) return false;
    try {
        if (!(await checkConnected()) && !(await connectPrinter())) return false;
        await ThermalPrinter.initialize();
        await ThermalPrinter.align({ align: "center" });
        await ThermalPrinter.bold({ bold: true });
        await ThermalPrinter.size({ width: 2, height: 2 });
        await ThermalPrinter.text({ text: "*** CHECKER ***" });
        await ThermalPrinter.size({ width: 1, height: 1 });
        await ThermalPrinter.text({ text: `#${data.transactionId.slice(-6)} | ${data.time}` });
        await ThermalPrinter.text({ text: "--------------------------------" });
        await ThermalPrinter.align({ align: "left" });
        await ThermalPrinter.bold({ bold: false });
        for (const item of data.items) {
            let line = `${item.qty}x ${item.name}`;
            if (item.modifiers) line += ` [${item.modifiers}]`;
            await ThermalPrinter.size({ width: 2, height: 1 });
            await ThermalPrinter.text({ text: line });
        }
        await ThermalPrinter.size({ width: 1, height: 1 });
        await ThermalPrinter.text({ text: "--------------------------------" });
        await ThermalPrinter.text({ text: "" });
        await ThermalPrinter.cut();
        return true;
    } catch (e) { console.error("[Printer] checker error:", e); return false; }
}

export async function testPrint(): Promise<boolean> {
    await loadPlugin();
    if (!isCapacitor || !ThermalPrinter) return false;
    try {
        if (!(await checkConnected()) && !(await connectPrinter())) return false;
        await ThermalPrinter.initialize();
        await ThermalPrinter.align({ align: "center" });
        await ThermalPrinter.bold({ bold: true });
        await ThermalPrinter.size({ width: 2, height: 2 });
        await ThermalPrinter.text({ text: "BIG BREW COFFEE" });
        await ThermalPrinter.size({ width: 1, height: 1 });
        await ThermalPrinter.bold({ bold: false });
        await ThermalPrinter.text({ text: "Printer Test OK!" });
        await ThermalPrinter.text({ text: new Date().toLocaleString("id-ID") });
        await ThermalPrinter.text({ text: "" });
        await ThermalPrinter.cut();
        return true;
    } catch (e) { console.error("[Printer] test error:", e); return false; }
}
