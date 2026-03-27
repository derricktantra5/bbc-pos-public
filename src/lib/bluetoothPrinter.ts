/**
 * Bluetooth ESC/POS Printer Utility (Capacitor Skeleton)
 * 
 * In a real production environment deploying to Android/iOS with Capacitor,
 * you would use a plugin like `@capacitor-community/bluetooth-serial`
 * or a specific ESC/POS plugin to connect to thermal printers.
 * 
 * This file provides the skeleton architecture for how the POS App
 * will interface with the thermal printer.
 */

export interface ReceiptData {
    storeName: string;
    date: string;
    transactionId: string;
    cashierName: string;
    items: {
        name: string;
        qty: number;
        price: number;
        modifiers?: string;
    }[];
    subtotal: number;
    taxRate?: number; // PPN percentage, e.g. 10 for 10%
    tax: number;
    total: number;
    paymentMethod: string;
}

export class BluetoothPrinterService {
    private isConnected: boolean = false;
    private deviceId: string | null = null;

    /**
     * Scan and connect to a paired Bluetooth thermal printer
     */
    async connect(): Promise<boolean> {
        console.log("[Printer] Attempting to connect to Bluetooth Printer...");
        // Example Capacitor logic:
        // const devices = await BluetoothSerial.list();
        // const printer = devices.find(d => d.name.includes("Printer"));
        // await BluetoothSerial.connect({ address: printer.address });

        this.isConnected = true;
        this.deviceId = "mock-printer-xyz";
        console.log("[Printer] Connected successfully to MVP Mock Printer.");
        return true;
    }

    /**
     * Send standard ESC/POS commands to print the receipt
     */
    async printReceipt(data: ReceiptData): Promise<void> {
        if (!this.isConnected) {
            console.warn("[Printer] Not connected via Bluetooth. Falling back to window.print()");
            window.print();
            return;
        }

        console.log(`[Printer] Printing receipt for Transaction ${data.transactionId}...`);

        // ESC/POS Command Mocks
        const commands = [
            "\x1B\x40", // Initialize printer
            "\x1B\x61\x01", // Center justify
            `${data.storeName}\n`,
            `${data.date}\n\n`,
            "\x1B\x61\x00", // Left justify
            "--------------------------------\n",
            ...data.items.map(i => {
                let line = `${i.name} x${i.qty}   Rp ${i.price}\n`;
                if (i.modifiers) {
                    line += `  └ ${i.modifiers}\n`;
                }
                return line;
            }),
            "--------------------------------\n",
            `Subtotal: Rp ${data.subtotal}\n`,
            `PPN(${data.taxRate ?? 10}%): Rp ${data.tax}\n`,
            `TOTAL:    Rp ${data.total}\n`,
            `Payment:  ${data.paymentMethod}\n`,
            "\n\n\n\n",
            "\x1D\x56\x00" // Cut paper
        ];

        // Example Capacitor transmission:
        // await BluetoothSerial.write({ value: commands.join("") });
        console.log("[Printer] Raw Command Payload:", commands.join(""));
        console.log("[Printer] Print job completed.");
    }

    /**
     * Disconnect the printer to save battery/resources
     */
    async disconnect(): Promise<void> {
        console.log("[Printer] Disconnecting Bluetooth Printer...");
        this.isConnected = false;
        this.deviceId = null;
    }
}

export const escPosPrinter = new BluetoothPrinterService();
