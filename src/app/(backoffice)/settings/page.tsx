"use client";

import { useState, useEffect } from "react";
import { Save, Settings, RefreshCw, Percent, Receipt, MessageSquare, CheckCircle2, Send, KeyRound } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function StoreSettingsPage() {
    const { showAlert } = useAlert();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testingFonnte, setTestingFonnte] = useState(false);

    const [form, setForm] = useState({
        storeName: "",
        address: "",
        phoneWa: "",
        instagram: "",
        website: "",
        taxRate: 10,
        fonnteToken: "",
        fonnteGroupId: "",
        posPin: "1234",
    });

    const fetchSettings = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/settings");
            if (res.ok) {
                const data = await res.json();
                setForm({
                    storeName: data.storeName || "",
                    address: data.address || "",
                    phoneWa: data.phoneWa || "",
                    instagram: data.instagram || "",
                    website: data.website || "",
                    taxRate: data.taxRate ?? 10,
                    fonnteToken: data.fonnteToken || "",
                    fonnteGroupId: data.fonnteGroupId || "",
                    posPin: data.posPin || "1234",
                });
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchSettings(); }, []);

    const handleSave = async () => {
        setSaving(true);
        try {
            const res = await fetch("/api/settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            if (!res.ok) throw new Error("Failed to save");
            showAlert("Store settings saved!", { type: "success" });
        } catch {
            showAlert("Failed to save settings", { type: "error" });
        } finally {
            setSaving(false);
        }
    };

    const handleTestFonnte = async () => {
        setTestingFonnte(true);
        try {
            // Save first so DB has latest token
            await fetch("/api/settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            const res = await fetch("/api/settings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "test-fonnte" }),
            });
            const data = await res.json();
            if (data.success) {
                showAlert("✅ Test message sent! Check your WhatsApp group.", { type: "success" });
            } else {
                showAlert("❌ Failed to send test message. Check token and group ID.", { type: "error" });
            }
        } catch {
            showAlert("Error testing Fonnte connection.", { type: "error" });
        } finally {
            setTestingFonnte(false);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading settings...</div>;

    return (
        <div className="space-y-6 max-w-2xl">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Store Settings</h1>
                    <p className="text-gray-600 mt-1">Configure tax, pricing rules, store info, and notifications</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={fetchSettings} disabled={loading} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                        <RefreshCw className="w-5 h-5 text-gray-500" />
                    </button>
                    <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all disabled:opacity-50">
                        <Save className="w-4 h-4" />
                        {saving ? "Saving..." : "Save Settings"}
                    </button>
                </div>
            </div>

            {/* Store Info */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex items-center gap-2 text-gray-700 font-bold border-b pb-3">
                    <Settings className="w-5 h-5 text-bbc-primary" />
                    <span>Store Information</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Nama Toko</label>
                        <input type="text" value={form.storeName} onChange={e => setForm({ ...form, storeName: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">No. WhatsApp</label>
                        <input type="text" value={form.phoneWa} onChange={e => setForm({ ...form, phoneWa: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Instagram</label>
                        <input type="text" value={form.instagram} onChange={e => setForm({ ...form, instagram: e.target.value })} placeholder="@bbccafe" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Website</label>
                        <input type="text" value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} placeholder="https://..." className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Alamat</label>
                        <input type="text" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>
                </div>
            </div>

            {/* Pricing Rules */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex items-center gap-2 text-gray-700 font-bold border-b pb-3">
                    <Receipt className="w-5 h-5 text-bbc-primary" />
                    <span>Pricing &amp; Tax Rules</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1 flex items-center gap-1">
                            <Percent className="w-4 h-4" /> PPN Tax Rate (%)
                        </label>
                        <input
                            type="number" min="0" max="100" step="0.5"
                            value={form.taxRate}
                            onChange={e => setForm({ ...form, taxRate: Number(e.target.value) })}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary font-mono"
                        />
                        <p className="text-xs text-gray-500 mt-1">Applied to all transactions. Default: 10%</p>
                    </div>

                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
                    Harga barista kini diatur per-produk. Edit produk → aktifkan &quot;Harga Barista&quot; untuk mengatur harga khusus barista.
                </div>
            </div>

            {/* POS Security PIN */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex items-center gap-2 text-gray-700 font-bold border-b pb-3">
                    <KeyRound className="w-5 h-5 text-bbc-primary" />
                    <span>POS Security PIN</span>
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Global POS PIN</label>
                    <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={form.posPin}
                        onChange={e => setForm({ ...form, posPin: e.target.value })}
                        className="w-40 border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono tracking-widest focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                    />
                    <p className="text-xs text-gray-500 mt-1">PIN ini digunakan untuk masuk ke semua POS terminal. Tidak terkait ke barista manapun.</p>
                </div>
            </div>

            {/* Fonnte WhatsApp */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex items-center gap-2 text-gray-700 font-bold border-b pb-3">
                    <MessageSquare className="w-5 h-5 text-green-600" />
                    <span>WhatsApp Notifications (Fonnte)</span>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Fonnte API Token</label>
                        <input
                            type="password"
                            value={form.fonnteToken}
                            onChange={e => setForm({ ...form, fonnteToken: e.target.value })}
                            placeholder="••••••••••••••••••"
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                        />
                        <p className="text-xs text-gray-500 mt-1">Get token from app.fonnte.com — leave blank to use FONNTE_TOKEN env var</p>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Target Group / Phone Number</label>
                        <input
                            type="text"
                            value={form.fonnteGroupId}
                            onChange={e => setForm({ ...form, fonnteGroupId: e.target.value })}
                            placeholder="628xxx or group ID"
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                        />
                        <p className="text-xs text-gray-500 mt-1">WhatsApp number (628xx) or Fonnte group ID to receive notifications</p>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleTestFonnte}
                            disabled={testingFonnte || (!form.fonnteToken && !form.fonnteGroupId)}
                            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg font-bold text-sm hover:bg-green-700 transition-colors disabled:opacity-50"
                        >
                            {testingFonnte ? (
                                <><RefreshCw className="w-4 h-4 animate-spin" /> Testing...</>
                            ) : (
                                <><Send className="w-4 h-4" /> Send Test Message</>
                            )}
                        </button>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <CheckCircle2 className="w-4 h-4 text-green-400" />
                            Saves settings before testing
                        </div>
                    </div>
                </div>

                <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-xs text-green-800">
                    <strong>Note:</strong> If FONNTE_TOKEN is set as an environment variable, it takes priority over this setting.
                </div>
            </div>
        </div>
    );
}
