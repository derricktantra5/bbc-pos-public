"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Save, Printer, CheckCircle } from "lucide-react";

export default function PrintSettingsPage() {
    const [settings, setSettings] = useState({
        storeName: "BBC Cafe",
        address: "Jl. Example No. 123",
        footerText: "Thank you for your visit!",
        showLogo: true,
        logoUrl: "/icon-512x512.png"
    });
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        const stored = localStorage.getItem("bbc_print_settings");
        if (stored) {
            try {
                setSettings(JSON.parse(stored));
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
    };

    return (
        <div className="min-h-full bg-gray-50 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden">
                <header className="bg-bbc-primary text-white p-6 flex items-center relative">
                    <Link href="/pos" className="mr-4 p-2 rounded-full hover:bg-white/20 transition">
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <div>
                        <h1 className="text-xl font-bold font-open-sauce">Receipt Print Settings</h1>
                        <p className="opacity-80 text-xs mt-1">Configure how receipts look for this specific device</p>
                    </div>
                </header>

                <div className="p-6 flex flex-col md:flex-row gap-8">
                    <form onSubmit={handleSave} className="flex-1 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Store Name (Header)</label>
                            <input
                                type="text"
                                name="storeName"
                                value={settings.storeName}
                                onChange={handleChange}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary focus:border-bbc-primary"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Address/Contact</label>
                            <textarea
                                name="address"
                                value={settings.address}
                                onChange={handleChange}
                                rows={2}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary focus:border-bbc-primary"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Footer Message</label>
                            <textarea
                                name="footerText"
                                value={settings.footerText}
                                onChange={handleChange}
                                rows={2}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary focus:border-bbc-primary"
                            />
                        </div>
                        <div className="flex items-center gap-3 pt-2">
                            <input
                                type="checkbox"
                                name="showLogo"
                                id="showLogo"
                                checked={settings.showLogo}
                                onChange={handleChange}
                                className="w-4 h-4 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary"
                            />
                            <label htmlFor="showLogo" className="text-sm font-medium text-gray-700 cursor-pointer">
                                Include Logo Icon
                            </label>
                        </div>
                        {settings.showLogo && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Logo URL</label>
                                <input
                                    type="text"
                                    name="logoUrl"
                                    value={settings.logoUrl}
                                    onChange={handleChange}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary focus:border-bbc-primary"
                                />
                            </div>
                        )}

                        <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                            <span className="text-sm text-green-600 font-medium flex items-center gap-1 opacity-0 transition-opacity" style={{ opacity: saved ? 1 : 0 }}>
                                <CheckCircle className="w-4 h-4" /> Saved Locally
                            </span>
                            <button
                                type="submit"
                                className="px-6 py-2 bg-bbc-primary text-white rounded-lg font-medium hover:bg-bbc-primary/90 flex items-center gap-2 transition"
                            >
                                <Save className="w-4 h-4" />
                                Save Settings
                            </button>
                        </div>
                    </form>

                    <div className="w-full md:w-64 flex flex-col items-center">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Live Preview</p>
                        <div className="bg-white border rounded shadow-sm w-full p-4 font-mono text-center flex flex-col text-xs leading-relaxed text-black" style={{ minHeight: '300px' }}>
                            {settings.showLogo && (
                                <img src={settings.logoUrl || "/icon-512x512.png"} alt="Logo" className="w-12 h-12 mx-auto grayscale mb-2 object-contain" />
                            )}
                            <h2 className="font-bold text-sm tracking-wider uppercase">{settings.storeName}</h2>
                            <p className="whitespace-pre-line mb-4">{settings.address}</p>
                            
                            <hr className="border-t border-dashed border-gray-400 my-2" />
                            <div className="flex justify-between w-full"><span>Item A</span><span>10.000</span></div>
                            <div className="flex justify-between w-full"><span>Item B</span><span>25.000</span></div>
                            <hr className="border-t border-dashed border-gray-400 my-2" />
                            
                            <p className="whitespace-pre-line mt-4 italic">{settings.footerText}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
