"use client";

import { useState, useEffect, useRef } from "react";
import { Save, CheckCircle, Upload, Image as ImageIcon, MapPin, Link2, Printer, Store, Smartphone, Bluetooth, Wifi, RefreshCw, Loader2 } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import PosPageHeader from "@/components/pos/PosPageHeader";

export default function PrintSettingsPage() {
    const [settings, setSettings] = useState({
        // DB Settings (StoreSetting)
        storeName: "BBC Cafe",
        address: "",
        phoneWa: "",
        instagram: "",
        website: "",
        printerAddress: "",
        logoUrl: "/icon-512x512.png",
        taxRate: 10, // PPN percentage
        
        // Local Device Settings
        footerText: "Thank you for your visit!",
        showLogo: true,
        autoPrintReceipt: true,
        printChecker: false,
        printSticker: false,
    });
    
    const [saved, setSaved] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(true);
    const [btDevices, setBtDevices] = useState<{ name: string; address: string }[]>([]);
    const [btScanning, setBtScanning] = useState(false);
    const [btConnected, setBtConnected] = useState(false);
    const [btTesting, setBtTesting] = useState(false);
    const [epsonTesting, setEpsonTesting] = useState(false);
    const [epsonIP, setEpsonIP] = useState("");
    const [btAddress, setBtAddress] = useState("");
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { showAlert } = useAlert();

    useEffect(() => {
        const loadSettings = async () => {
            // Load DB Settings
            try {
                const res = await fetch("/api/settings");
                if (res.ok) {
                    const dbData = await res.json();
                    if (dbData) {
                        setSettings(prev => ({
                            ...prev,
                            storeName: dbData.storeName || prev.storeName,
                            address: dbData.address || prev.address,
                            phoneWa: dbData.phoneWa || prev.phoneWa,
                            instagram: dbData.instagram || prev.instagram,
                            website: dbData.website || prev.website,
                            printerAddress: dbData.printerAddress || prev.printerAddress,
                            logoUrl: dbData.logoUrl || prev.logoUrl,
                            taxRate: dbData.taxRate !== undefined ? dbData.taxRate : prev.taxRate,
                        }));
                    }
                }
            } catch (err) {
                console.error("Failed to load global store settings:", err);
            }

            // Load Local Settings
            const stored = localStorage.getItem("bbc_print_settings");
            if (stored) {
                try {
                    const p = JSON.parse(stored);
                    setSettings(prev => ({
                        ...prev, 
                        footerText: p.footerText ?? prev.footerText,
                        showLogo: p.showLogo ?? prev.showLogo,
                        autoPrintReceipt: p.autoPrintReceipt ?? prev.autoPrintReceipt,
                        printChecker: p.printChecker ?? prev.printChecker,
                        printSticker: p.printSticker ?? prev.printSticker
                    }));
                } catch (e) {
                    console.error("Failed to parse local print settings");
                }
            }
            setLoading(false);
        };

        loadSettings();
    }, []);

    // Load saved printer addresses
    useEffect(() => {
        setBtAddress(localStorage.getItem("bbc_bt_printer_address") || "");
        setEpsonIP(localStorage.getItem("bbc_epson_printer_ip") || "");
    }, []);

    const handleBtScan = async () => {
        setBtScanning(true);
        try {
            const { listPairedDevices } = await import("@/lib/bluetoothPrinter");
            const devices = await listPairedDevices();
            setBtDevices(devices);
            if (devices.length === 0) showAlert("Tidak ada device Bluetooth yang terpair. Pair dulu di Settings Android.", { type: "warning" });
        } catch (e) {
            showAlert("Bluetooth scan gagal. Pastikan di Capacitor Android.", { type: "error" });
        } finally {
            setBtScanning(false);
        }
    };

    const handleBtConnect = async (address: string) => {
        try {
            const { connectPrinter } = await import("@/lib/bluetoothPrinter");
            const ok = await connectPrinter(address);
            if (ok) {
                setBtAddress(address);
                setBtConnected(true);
                showAlert("Printer terhubung!", { type: "success" });
            } else {
                showAlert("Gagal connect ke printer", { type: "error" });
            }
        } catch {
            showAlert("Connect error", { type: "error" });
        }
    };

    const handleBtTest = async () => {
        setBtTesting(true);
        try {
            const { testPrint } = await import("@/lib/bluetoothPrinter");
            const ok = await testPrint();
            showAlert(ok ? "Test print berhasil!" : "Test print gagal. Cek koneksi Bluetooth.", { type: ok ? "success" : "error" });
        } catch {
            showAlert("Test print error", { type: "error" });
        } finally {
            setBtTesting(false);
        }
    };

    const handleEpsonTest = async () => {
        if (!epsonIP) { showAlert("Masukkan IP address Epson dulu.", { type: "warning" }); return; }
        setEpsonTesting(true);
        try {
            const { testEpsonPrint, saveEpsonIP } = await import("@/lib/networkPrinter");
            saveEpsonIP(epsonIP);
            const ok = await testEpsonPrint(epsonIP);
            showAlert(ok ? "Epson test print OK!" : "Gagal print ke Epson. Cek IP & jaringan.", { type: ok ? "success" : "error" });
        } catch {
            showAlert("Epson error", { type: "error" });
        } finally {
            setEpsonTesting(false);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        if (type === "checkbox") {
            setSettings(prev => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
        } else {
            setSettings(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        
        // Save Global Settings to DB
        try {
            await fetch("/api/settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    storeName: settings.storeName,
                    address: settings.address,
                    phoneWa: settings.phoneWa,
                    instagram: settings.instagram,
                    website: settings.website,
                    printerAddress: settings.printerAddress,
                    logoUrl: settings.logoUrl,
                    taxRate: settings.taxRate
                })
            });
        } catch (e) {
            console.error("Failed to save global settings:", e);
        }

        // Save Local Settings to localStorage
        localStorage.setItem("bbc_print_settings", JSON.stringify({
            footerText: settings.footerText,
            showLogo: settings.showLogo,
            autoPrintReceipt: settings.autoPrintReceipt,
            printChecker: settings.printChecker,
            printSticker: settings.printSticker,
            storeName: settings.storeName,
            storeAddress: settings.address,
            storeInstagram: settings.instagram,
        }));
        if (epsonIP) localStorage.setItem("bbc_epson_printer_ip", epsonIP);

        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
        showAlert("Configuration saved successfully!", { type: "success" });
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch("/api/upload", {
                method: "POST",
                body: formData
            });

            if (!res.ok) throw new Error("Upload failed");
            const data = await res.json();
            setSettings(prev => ({ ...prev, logoUrl: data.url }));

            // Auto-save logoUrl to DB immediately so it persists on navigation
            await fetch("/api/settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ logoUrl: data.url }),
            });

            showAlert("Logo uploaded and saved!", { type: "success" });
        } catch (error) {
            console.error(error);
            showAlert("Failed to upload image.", { type: "error" });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col h-full bg-gray-50">
                <PosPageHeader title="Receipt Print Settings" subtitle="Configure layout & behavior for this POS device" />
                <div className="flex justify-center p-12"><span className="animate-spin w-8 h-8 border-4 border-gray-300 border-t-bbc-primary rounded-full" /></div>
            </div>
        )
    }

    return (
        <div className="flex flex-col h-full bg-gray-50">
            <PosPageHeader
                title="Receipt Print Settings"
                subtitle="Configure global store data & local printing behaviors"
                actions={
                    saved ? (
                        <span className="text-sm text-green-300 font-bold flex items-center gap-1.5 px-3 py-1 bg-black/20 rounded-full border border-green-400/30">
                            <CheckCircle className="w-4 h-4" /> Config Saved
                        </span>
                    ) : undefined
                }
            />

            <div className="flex-1 overflow-y-auto p-4 md:p-8">
                <div className="flex flex-col lg:flex-row gap-8 w-full max-w-none">
                    <form onSubmit={handleSave} className="flex-[2] space-y-6">
                        
                        <div className="bg-white p-5 md:p-8 border border-gray-200 rounded-3xl space-y-5 shadow-sm">
                            <h2 className="font-black text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
                                <Store className="w-5 h-5 text-bbc-primary" /> Store Information (Global)
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div className="col-span-1 md:col-span-2">
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Store Name (Header)</label>
                                    <input
                                        type="text" name="storeName" value={settings.storeName} onChange={handleChange} required
                                        className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:bg-white focus:ring-0 focus:border-bbc-primary text-gray-900 font-bold outline-none transition-colors"
                                    />
                                </div>
                                <div className="col-span-1 md:col-span-2">
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Full Address</label>
                                    <textarea
                                        name="address" value={settings.address} onChange={handleChange} rows={2}
                                        className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:bg-white focus:ring-0 focus:border-bbc-primary text-gray-900 font-medium outline-none transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">WhatsApp / Phone</label>
                                    <input
                                        type="text" name="phoneWa" value={settings.phoneWa} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:bg-white focus:ring-0 focus:border-bbc-primary text-gray-900 font-medium outline-none transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2 whitespace-nowrap">Instagram / Social Link</label>
                                    <input
                                        type="text" name="instagram" value={settings.instagram} onChange={handleChange}
                                        placeholder="@bbccoffee"
                                        className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:bg-white focus:ring-0 focus:border-bbc-primary text-gray-900 font-medium outline-none transition-colors"
                                    />
                                </div>
                                <div className="col-span-1 md:col-span-2">
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Tax Rate / PPN (%)</label>
                                    <div className="flex gap-2 items-center">
                                        <input
                                            type="number" name="taxRate" value={settings.taxRate} onChange={handleChange}
                                            min="0" max="100" step="0.5"
                                            className="w-32 px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:bg-white focus:ring-0 focus:border-bbc-primary text-gray-900 font-black text-lg outline-none transition-colors text-center"
                                        />
                                        <span className="text-gray-500 font-bold">%</span>
                                        <span className="text-xs text-gray-400 font-medium ml-2">Applied to all transactions & shown on receipts</span>
                                    </div>
                                </div>
                                <div className="col-span-1 md:col-span-2">
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Footer Message (Local Config)</label>
                                    <textarea
                                        name="footerText" value={settings.footerText} onChange={handleChange} rows={2}
                                        className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:bg-white focus:ring-0 focus:border-bbc-primary text-gray-900 font-medium outline-none transition-colors"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="bg-white p-5 md:p-6 border border-gray-200 rounded-3xl space-y-5 shadow-sm">
                            <h2 className="font-black text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
                                <Printer className="w-5 h-5 text-bbc-primary" /> Hardware & Logo Setting
                            </h2>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Thermal IP Printer Address</label>
                                <input
                                    type="text" name="printerAddress" value={settings.printerAddress} onChange={handleChange}
                                    placeholder="192.168.1.100 or Bluetooth MAC"
                                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:bg-white focus:ring-0 focus:border-bbc-primary text-gray-900 font-mono font-bold outline-none transition-colors"
                                />
                                <p className="text-xs text-orange-600 font-bold bg-orange-50 border border-orange-100 rounded-lg p-2.5 mt-3 inline-block uppercase tracking-wider">Required for raw direct IP printing. Leave blank for web-print dialog.</p>
                            </div>

                            <div className="pt-4 border-t border-gray-100">
                                <label className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-xl bg-gray-50/50 cursor-pointer hover:border-bbc-primary transition-colors mb-4">
                                    <input
                                        type="checkbox" name="showLogo" checked={settings.showLogo} onChange={handleChange}
                                        className="w-5 h-5 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary flex-shrink-0"
                                    />
                                    <span className="font-bold text-gray-800">Include Logo on Receipt Printout</span>
                                </label>
                                
                                {settings.showLogo && (
                                    <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/50 border-dashed animate-in fade-in slide-in-from-top-2">
                                        <p className="block text-sm text-gray-500 font-medium mb-3 pl-1">Upload a high-contrast monochrome image for perfect thermal rendering.</p>
                                        <div className="flex items-center gap-5">
                                            <div className="w-20 h-20 border-2 border-gray-200 rounded-xl bg-white flex items-center justify-center overflow-hidden shadow-sm">
                                                {settings.logoUrl ? 
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain p-2 grayscale contrast-125" /> :
                                                    <ImageIcon className="text-gray-300 w-8 h-8" />
                                                }
                                            </div>
                                            <div className="flex-1">
                                                <button 
                                                    type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading}
                                                    className="px-5 py-2.5 border-2 border-gray-200 bg-white rounded-xl text-sm font-bold hover:bg-gray-50 hover:border-bbc-primary hover:text-bbc-primary transition-all flex items-center gap-2 active:scale-95"
                                                >
                                                    <Upload className="w-4 h-4" /> {uploading ? "Uploading..." : "Change Logo"}
                                                </button>
                                                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="bg-white p-5 md:p-6 border border-gray-200 rounded-3xl space-y-4 shadow-sm">
                            <h2 className="font-black text-gray-900 border-b border-gray-100 pb-3">Local Device Behaviors</h2>
                            <div className="grid grid-cols-1 gap-3">
                                <label className="flex items-start gap-4 p-4 border-2 border-gray-200 rounded-xl bg-gray-50/50 cursor-pointer hover:border-bbc-primary transition-colors">
                                    <input
                                        type="checkbox" name="autoPrintReceipt" checked={settings.autoPrintReceipt} onChange={handleChange}
                                        className="w-5 h-5 mt-0.5 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary flex-shrink-0"
                                    />
                                    <div>
                                        <span className="block font-bold text-gray-900 text-sm">Post-Transaction Print</span>
                                        <span className="block text-xs font-medium text-gray-500 mt-0.5">Auto-print customer receipt when order succeeds without prompting.</span>
                                    </div>
                                </label>

                                <label className="flex items-start gap-4 p-4 border-2 border-gray-200 rounded-xl bg-gray-50/50 cursor-pointer hover:border-bbc-primary transition-colors">
                                    <input
                                        type="checkbox" name="printChecker" checked={settings.printChecker} onChange={handleChange}
                                        className="w-5 h-5 mt-0.5 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary flex-shrink-0"
                                    />
                                    <div>
                                        <span className="block font-bold text-gray-900 text-sm">Kitchen Checker</span>
                                        <span className="block text-xs font-medium text-gray-500 mt-0.5">Print a secondary docket for bar/kitchen fulfillment.</span>
                                    </div>
                                </label>

                                <label className="flex items-start gap-4 p-4 border-2 border-gray-200 rounded-xl bg-gray-50/50 cursor-pointer hover:border-bbc-primary transition-colors">
                                    <input
                                        type="checkbox" name="printSticker" checked={settings.printSticker} onChange={handleChange}
                                        className="w-5 h-5 mt-0.5 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary flex-shrink-0"
                                    />
                                    <div>
                                        <span className="block font-bold text-gray-900 text-sm">Cup Stickers</span>
                                        <span className="block text-xs font-medium text-gray-500 mt-0.5">Generate and print label stickers per item (requires compatible ESC/POS sticker mode).</span>
                                    </div>
                                </label>
                            </div>
                        </div>

                        {/* Bluetooth Printer (RPP02N) */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <Bluetooth className="w-5 h-5 text-blue-600" />
                                <h3 className="text-base font-bold text-gray-900">Bluetooth Printer (RPP02N)</h3>
                            </div>
                            <div className="bg-blue-50 rounded-xl p-4 space-y-3">
                                {btAddress && (
                                    <div className="flex items-center gap-2 text-sm">
                                        <div className={`w-2 h-2 rounded-full ${btConnected ? "bg-green-500" : "bg-gray-400"}`} />
                                        <span className="font-mono text-gray-700">{btAddress}</span>
                                        <span className={`text-xs font-bold ${btConnected ? "text-green-600" : "text-gray-500"}`}>
                                            {btConnected ? "Connected" : "Saved"}
                                        </span>
                                    </div>
                                )}
                                <div className="flex gap-2">
                                    <button type="button" onClick={handleBtScan} disabled={btScanning}
                                        className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold disabled:opacity-50 active:scale-95 transition-transform">
                                        {btScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                                        {btScanning ? "Scanning..." : "Scan Devices"}
                                    </button>
                                    <button type="button" onClick={handleBtTest} disabled={btTesting || !btAddress}
                                        className="flex items-center gap-2 px-3 py-2 bg-white border border-blue-300 text-blue-700 rounded-lg text-sm font-bold disabled:opacity-50 active:scale-95 transition-transform">
                                        {btTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
                                        Test Print
                                    </button>
                                </div>
                                {btDevices.length > 0 && (
                                    <div className="space-y-1">
                                        <p className="text-xs font-bold text-gray-500 uppercase">Paired Devices:</p>
                                        {btDevices.map(d => (
                                            <button key={d.address} type="button" onClick={() => handleBtConnect(d.address)}
                                                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${d.address === btAddress ? "bg-blue-600 text-white" : "bg-white hover:bg-blue-100 text-gray-900"}`}>
                                                {d.name} <span className="text-xs opacity-70">{d.address}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Epson Network Printer (TM-T82) */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <Wifi className="w-5 h-5 text-green-600" />
                                <h3 className="text-base font-bold text-gray-900">Epson TM-T82 (LAN Sticker)</h3>
                            </div>
                            <div className="bg-green-50 rounded-xl p-4 space-y-3">
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={epsonIP}
                                        onChange={e => setEpsonIP(e.target.value)}
                                        placeholder="IP Address (e.g. 192.168.1.100)"
                                        className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 font-mono"
                                    />
                                    <button type="button" onClick={handleEpsonTest} disabled={epsonTesting || !epsonIP}
                                        className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-bold disabled:opacity-50 active:scale-95 transition-transform">
                                        {epsonTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
                                        Test
                                    </button>
                                </div>
                                <p className="text-xs text-gray-500">Epson TM-T82 harus terhubung ke jaringan WiFi yang sama. Port default: 80/8008.</p>
                            </div>
                        </div>

                        {/* Spacer for fixed floating button */}
                        <div className="h-10"></div>
                        
                        <div className="fixed bottom-0 left-0 lg:left-0 right-0 p-4 border-t border-gray-200 bg-white/80 backdrop-blur-md shadow-[0_-10px_30px_rgba(0,0,0,0.05)] z-20 md:static md:bg-transparent md:border-t-0 md:p-0 md:shadow-none">
                            <button
                                type="submit"
                                className="w-full px-8 py-4 bg-black text-white rounded-xl font-bold hover:bg-gray-800 flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95 text-lg max-w-4xl mx-auto"
                            >
                                <Save className="w-6 h-6" /> Save Print Configurations
                            </button>
                        </div>
                    </form>

                    <div className="flex-1 flex flex-col items-center">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Receipt Preview</p>
                        <div className="bg-white border-x border-b border-t-8 border-t-bbc-primary shadow-xl w-full max-w-[320px] p-6 lg:p-8 font-mono text-center flex flex-col leading-relaxed text-gray-900 selection:bg-gray-200 relative mb-12 transform hover:scale-105 transition-transform duration-300">
                            
                            {/* Zig-zag bottom edge effect using CSS */}
                            <div className="absolute -bottom-2 left-0 w-full h-4 bg-[length:16px_16px] bg-[linear-gradient(-45deg,transparent_75%,white_75%),linear-gradient(45deg,transparent_75%,white_75%)] drop-shadow-[0_4px_2px_rgba(0,0,0,0.05)]"></div>

                            {settings.showLogo && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={settings.logoUrl || "/icon-512x512.png"} alt="Logo" className="w-20 h-20 mx-auto grayscale mb-5 object-contain brightness-0 contrast-125 mix-blend-multiply opacity-90" />
                            )}
                            <h2 className="font-black text-xl tracking-wide uppercase leading-tight mb-2 text-black">{settings.storeName || "STORE NAME"}</h2>
                            <p className="whitespace-pre-line text-[11px] text-gray-600 font-bold px-4 leading-snug">{settings.address || "123 Street Name, City, Country"}</p>
                            
                            {settings.phoneWa && <p className="text-[11px] mt-2 font-bold text-gray-600">Tel: {settings.phoneWa}</p>}
                            
                            <hr className="border-t-2 border-dashed border-gray-400 my-5" />
                            <div className="text-left text-[11px] mb-2 font-bold flex justify-between">
                                <div>
                                    <p>22/03/24 14:30</p>
                                    <p>Trx: <span className="text-black">#INV-123456</span></p>
                                    <p>Kasir: BBC Admin</p>
                                </div>
                                <div className="text-right">
                                    <p>Pelanggan:</p>
                                    <p className="text-black">WALK-IN</p>
                                </div>
                            </div>
                            <hr className="border-t-2 border-dashed border-gray-400 my-5" />

                            <div className="flex justify-between w-full font-black text-sm mb-1 text-black"><span>Mochaccino Ice</span><span>38.000</span></div>
                            <div className="text-left text-[11px] text-gray-600 font-bold pl-2 flex justify-between"><span>- Less Sugar</span><span></span></div>
                            <div className="text-left text-[11px] text-gray-600 font-bold pl-2 flex justify-between"><span>- Oat Milk</span><span>+10.000</span></div>
                            
                            <div className="flex justify-between w-full font-black text-sm mt-3 mb-1 text-black"><span>Butter Croissant</span><span>25.000</span></div>
                            
                            <hr className="border-t border-gray-800 my-5" />
                            <div className="flex justify-between w-full font-bold text-sm mb-1 text-gray-600"><span>Subtotal</span><span>73.000</span></div>
                            <div className="flex justify-between w-full font-bold text-sm mb-2 text-gray-600"><span>PPN ({settings.taxRate}%)</span><span>{Math.round(73000 * settings.taxRate / 100).toLocaleString("id-ID")}</span></div>
                            
                            <div className="flex justify-between w-full font-black text-lg text-black bg-gray-100 p-2 -mx-2 mb-2"><span>TOTAL</span><span>{(73000 + Math.round(73000 * settings.taxRate / 100)).toLocaleString("id-ID")}</span></div>
                            <div className="flex justify-between w-full font-bold text-sm text-gray-600"><span>CASH</span><span>100.000</span></div>
                            <div className="flex justify-between w-full font-bold text-sm text-gray-600"><span>CHANGE</span><span>19.700</span></div>
                            
                            <hr className="border-t border-gray-800 my-5" />
                            <p className="whitespace-pre-line mt-2 text-[11px] font-bold tracking-tight text-gray-700 leading-snug">{settings.footerText}</p>
                            
                            {(settings.instagram || settings.website) && (
                                <div className="mt-3 text-[11px] font-bold text-gray-500">
                                    {settings.instagram && <p>{settings.instagram}</p>}
                                    {settings.website && <p>{settings.website}</p>}
                                </div>
                            )}

                            {/* Barcode mock */}
                            <div className="mt-5 h-12 w-3/4 mx-auto opacity-70 border-x-4 border-black" style={{backgroundImage: "repeating-linear-gradient(to right, transparent, transparent 1px, black 1px, black 3px, transparent 3px, transparent 4px, black 4px, black 6px)", backgroundSize: "100% 100%"}}></div>
                            <p className="text-[9px] font-bold mt-1 tracking-widest text-black/60">1234567890123</p>

                            <p className="text-[9px] mt-6 text-gray-400 font-bold uppercase tracking-widest mb-2">Powered by BBC POS</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
