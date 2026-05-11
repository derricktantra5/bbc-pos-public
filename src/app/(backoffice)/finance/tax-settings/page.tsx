"use client";

import { useEffect, useState } from "react";
import { Calculator, Save, ToggleLeft, ToggleRight, AlertCircle, Info } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type TaxConfig = {
    ppn: { enabled: boolean; rate: number };
    pph: { enabled: boolean; rate: number };
    serviceCharge: { enabled: boolean; rate: number };
};

export default function TaxSettingsPage() {
    const { showAlert } = useAlert();
    const [config, setConfig] = useState<TaxConfig | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => { fetchConfig(); }, []);

    const fetchConfig = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/finance/tax-settings");
            if (!res.ok) throw new Error("Failed to load tax settings");
            setConfig(await res.json());
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    const save = async () => {
        if (!config) return;
        setSaving(true);
        try {
            const res = await fetch("/api/finance/tax-settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(config),
            });
            if (!res.ok) throw new Error("Failed to save");
            showAlert("Tax settings saved", { type: "success" });
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setSaving(false);
        }
    };

    if (loading || !config) {
        return <div className="p-8 text-center text-gray-500">Loading...</div>;
    }

    const TaxRow = ({
        title,
        description,
        type,
        whenOn,
    }: {
        title: string;
        description: string;
        type: "ppn" | "pph" | "serviceCharge";
        whenOn: string;
    }) => {
        const c = config[type];
        const setEnabled = (v: boolean) => setConfig({ ...config, [type]: { ...c, enabled: v } } as TaxConfig);
        const setRate = (v: number) => setConfig({ ...config, [type]: { ...c, rate: v } } as TaxConfig);

        return (
            <div className={`border-2 rounded-xl p-5 transition-colors ${c.enabled ? "border-bbc-primary/30 bg-bbc-primary/5" : "border-gray-200 bg-white"}`}>
                <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                        <h3 className="font-bold text-gray-900 mb-1">{title}</h3>
                        <p className="text-sm text-gray-600">{description}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setEnabled(!c.enabled)}
                        className={`shrink-0 px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors ${
                            c.enabled ? "bg-bbc-primary text-white" : "bg-gray-100 text-gray-600"
                        }`}
                    >
                        {c.enabled ? <><ToggleRight className="w-5 h-5" /> ON</> : <><ToggleLeft className="w-5 h-5" /> OFF</>}
                    </button>
                </div>

                {c.enabled && (
                    <div className="mt-4 flex items-end gap-3">
                        <div className="flex-1">
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Rate (%)</label>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={c.rate}
                                onChange={e => setRate(Number(e.target.value))}
                                className="w-full border border-gray-300 rounded-lg p-3 text-lg font-bold font-mono focus:outline-none focus:border-bbc-primary"
                            />
                        </div>
                        <div className="text-xs text-gray-500 pb-3 italic">{whenOn}</div>
                    </div>
                )}

                {!c.enabled && (
                    <p className="mt-3 text-xs text-gray-400 italic flex items-center gap-1">
                        <Info className="w-3.5 h-3.5" /> Tidak dihitung. Toggle ON untuk aktifkan.
                    </p>
                )}
            </div>
        );
    };

    return (
        <div className="max-w-3xl mx-auto p-6 space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="flex items-center gap-4 mb-2">
                    <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
                        <Calculator className="w-7 h-7" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Tax Settings</h1>
                        <p className="text-gray-500 text-sm">Toggle pajak ON/OFF + atur rate. Default semua OFF (rate 0%).</p>
                    </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mt-4 flex gap-2 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p>
                        Toggle ON akan langsung aktif di POS dan payroll. Pastikan rate sesuai aturan terbaru sebelum aktivasi.
                        Saat OFF, pajak tetap dihitung sebagai 0% (tidak ada potongan/tambahan).
                    </p>
                </div>
            </div>

            <div className="space-y-4">
                <TaxRow
                    title="PPN (Pajak Pertambahan Nilai)"
                    description="Pajak konsumsi yang ditambahkan ke harga jual (output) atau dibayarkan saat pembelian (input)"
                    type="ppn"
                    whenOn="Dipakai di POS checkout (PPN keluaran) + PO receive (PPN masukan)"
                />
                <TaxRow
                    title="PPh 21 (Pajak Penghasilan Karyawan)"
                    description="Pajak yang dipotong dari gaji karyawan saat payroll"
                    type="pph"
                    whenOn="Dipakai di payroll calculation"
                />
                <TaxRow
                    title="Service Charge"
                    description="Biaya layanan yang ditambahkan ke total bill customer"
                    type="serviceCharge"
                    whenOn="Dipakai di POS checkout"
                />
            </div>

            <div className="flex justify-end">
                <button
                    onClick={save}
                    disabled={saving}
                    className="px-6 py-3 bg-black text-white font-bold rounded-xl shadow-md hover:bg-gray-800 disabled:opacity-50 active:scale-95 transition-transform flex items-center gap-2"
                >
                    <Save className="w-5 h-5" /> {saving ? "Saving..." : "Save Tax Settings"}
                </button>
            </div>
        </div>
    );
}
