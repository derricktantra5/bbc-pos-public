"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, Save, CheckCircle, Upload, Image as ImageIcon } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function PrintSettingsPage() {
    const [settings, setSettings] = useState({
        storeName: "BBC Cafe",
        address: "Jl. Example No. 123",
        footerText: "Thank you for your visit!",
        showLogo: true,
        logoUrl: "/icon-512x512.png",
        autoPrintReceipt: true,
        printChecker: false,
        printSticker: false,
    });
    
    const [saved, setSaved] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { showAlert } = useAlert();

    useEffect(() => {
        const stored = localStorage.getItem("bbc_print_settings");
        if (stored) {
            try {
                setSettings({...settings, ...JSON.parse(stored)});
            } catch (e) {
                console.error("Failed to parse print settings");
            }
        }
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        if (type === "checkbox") {
            setSettings(prev => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
        } else {
            setSettings(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        localStorage.setItem("bbc_print_settings", JSON.stringify(settings));
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
        showAlert("Print settings saved to device!", { type: "success" });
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
            showAlert("Logo uploaded successfully!", { type: "success" });
        } catch (error) {
            console.error(error);
            showAlert("Failed to upload image.", { type: "error" });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    return (
        <div className="min-h-full bg-gray-50 flex items-start justify-center p-4 py-8">
            <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden">
                <header className="bg-bbc-primary text-white p-6 flex flex-col items-center relative">
                    <Link href="/pos" className="absolute left-6 top-6 p-2 rounded-full hover:bg-white/20 transition">
                        <ArrowLeft className="w-6 h-6" />
                    </Link>
                    <h1 className="text-2xl font-bold font-open-sauce">Receipt Print Settings</h1>
                    <p className="opacity-80 text-sm mt-1">Configure layout & behavior for this POS device</p>
                </header>

                <div className="p-6 flex flex-col lg:flex-row gap-8">
                    <form onSubmit={handleSave} className="flex-[2] space-y-6">
                        
                        <div className="bg-gray-50 p-4 border border-gray-100 rounded-xl space-y-4">
                            <h2 className="font-bold text-gray-900 border-b pb-2">Receipt Info</h2>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Store Name (Header)</label>
                                <input
                                    type="text"
                                    name="storeName"
                                    value={settings.storeName}
                                    onChange={handleChange}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary focus:border-bbc-primary text-sm"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Address / Contact</label>
                                <textarea
                                    name="address"
                                    value={settings.address}
                                    onChange={handleChange}
                                    rows={2}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary focus:border-bbc-primary text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Footer Message</label>
                                <textarea
                                    name="footerText"
                                    value={settings.footerText}
                                    onChange={handleChange}
                                    rows={2}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary focus:border-bbc-primary text-sm"
                                />
                            </div>
                        </div>

                        <div className="bg-gray-50 p-4 border border-gray-100 rounded-xl space-y-4">
                            <h2 className="font-bold text-gray-900 border-b pb-2">Logo Settings</h2>
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    name="showLogo"
                                    id="showLogo"
                                    checked={settings.showLogo}
                                    onChange={handleChange}
                                    className="w-4 h-4 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary"
                                />
                                <label htmlFor="showLogo" className="text-sm font-bold text-gray-700 cursor-pointer">
                                    Include Logo on Receipt
                                </label>
                            </div>
                            {settings.showLogo && (
                                <div className="pl-7">
                                    <label className="block text-sm text-gray-500 mb-2">Upload a black & white logo for best thermal printing results.</label>
                                    <div className="flex items-center gap-4">
                                        <div className="w-16 h-16 border rounded bg-white flex items-center justify-center overflow-hidden">
                                            {settings.logoUrl ? 
                                                <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain p-1" /> :
                                                <ImageIcon className="text-gray-300 w-8 h-8" />
                                            }
                                        </div>
                                        <button 
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={uploading}
                                            className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-100 transition flex items-center gap-2"
                                        >
                                            <Upload className="w-4 h-4" /> {uploading ? "Uploading..." : "Change Logo"}
                                        </button>
                                        <input 
                                            type="file" 
                                            accept="image/*" 
                                            ref={fileInputRef}
                                            onChange={handleFileUpload}
                                            className="hidden"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="bg-gray-50 p-4 border border-gray-100 rounded-xl space-y-4">
                            <h2 className="font-bold text-gray-900 border-b pb-2">Printing Behavior</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <label className="flex items-start gap-3 p-3 border rounded-lg bg-white cursor-pointer hover:border-bbc-primary">
                                    <input
                                        type="checkbox"
                                        name="autoPrintReceipt"
                                        checked={settings.autoPrintReceipt}
                                        onChange={handleChange}
                                        className="w-5 h-5 mt-0.5 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary"
                                    />
                                    <div>
                                        <span className="block font-bold text-gray-900 text-sm">Post-Transaction Print</span>
                                        <span className="block text-xs text-gray-500">Auto-print customer receipt when order succeeds.</span>
                                    </div>
                                </label>

                                <label className="flex items-start gap-3 p-3 border rounded-lg bg-white cursor-pointer hover:border-bbc-primary">
                                    <input
                                        type="checkbox"
                                        name="printChecker"
                                        checked={settings.printChecker}
                                        onChange={handleChange}
                                        className="w-5 h-5 mt-0.5 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary"
                                    />
                                    <div>
                                        <span className="block font-bold text-gray-900 text-sm">Kitchen Checker</span>
                                        <span className="block text-xs text-gray-500">Print a secondary docket for bar/kitchen.</span>
                                    </div>
                                </label>

                                <label className="flex items-start gap-3 p-3 border rounded-lg bg-white cursor-pointer hover:border-bbc-primary">
                                    <input
                                        type="checkbox"
                                        name="printSticker"
                                        checked={settings.printSticker}
                                        onChange={handleChange}
                                        className="w-5 h-5 mt-0.5 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary"
                                    />
                                    <div>
                                        <span className="block font-bold text-gray-900 text-sm">Cup Stickers</span>
                                        <span className="block text-xs text-gray-500">Print label stickers per item (if compatible printer).</span>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <div className="pt-4 flex items-center justify-between">
                            <span className="text-sm text-green-600 font-bold flex items-center gap-1 opacity-0 transition-opacity" style={{ opacity: saved ? 1 : 0 }}>
                                <CheckCircle className="w-5 h-5" /> Saved Globally
                            </span>
                            <button
                                type="submit"
                                className="px-8 py-3 bg-bbc-primary text-white rounded-xl font-bold hover:bg-bbc-primary/90 flex items-center gap-2 transition"
                            >
                                <Save className="w-5 h-5" />
                                Save Configuration
                            </button>
                        </div>
                    </form>

                    <div className="flex-1 flex flex-col items-center">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Thermal Preview</p>
                        <div className="bg-white border-x border-b border-t-4 border-t-gray-300 shadow-lg w-full max-w-[300px] p-6 font-mono text-center flex flex-col text-sm leading-relaxed text-black selection:bg-gray-200">
                            {settings.showLogo && (
                                <img src={settings.logoUrl || "/icon-512x512.png"} alt="Logo" className="w-16 h-16 mx-auto grayscale mb-4 object-contain brightness-0 contrast-125 mix-blend-multiply" />
                            )}
                            <h2 className="font-bold text-lg tracking-wide uppercase leading-tight">{settings.storeName}</h2>
                            <p className="whitespace-pre-line mb-6 text-xs text-gray-600">{settings.address}</p>
                            
                            <hr className="border-t-2 border-dashed border-gray-800 my-4" />
                            <div className="text-left text-xs mb-2">
                                <p>Date: {new Date().toLocaleDateString('id-ID')}</p>
                                <p>Order: #PREVIEW-001</p>
                            </div>
                            <hr className="border-t-2 border-dashed border-gray-800 my-4" />

                            <div className="flex justify-between w-full font-bold"><span>Americano</span><span>20.000</span></div>
                            <div className="text-left text-xs text-gray-500 pl-2">- Less Sugar</div>
                            
                            <div className="flex justify-between w-full font-bold mt-2"><span>Croissant</span><span>15.000</span></div>
                            
                            <hr className="border-t border-gray-800 my-4" />
                            <div className="flex justify-between w-full font-bold text-base"><span>TOTAL</span><span>35.000</span></div>
                            <hr className="border-t border-gray-800 my-4" />
                            
                            <p className="whitespace-pre-line mt-4 italic text-xs tracking-tight">{settings.footerText}</p>
                            <p className="text-[10px] mt-2 text-gray-400">Powered by BBC POS</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
