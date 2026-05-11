"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, X, Package, ArrowDownToLine } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type Asset = {
    id: string;
    name: string;
    quantity: number;
    acquisitionCost: number;
    salvageValue: number;
    usefulLifeYears: number;
    acquiredAt: string;
    category: string | null;
    notes: string | null;
    monthsElapsed: number;
    monthsTotal: number;
    monthlyDep: number;
    accumulatedDep: number;
    netBookValue: number;
};

const fmt = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");

const CATEGORY_COLORS: Record<string, string> = {
    EQUIPMENT: "bg-blue-100 text-blue-700",
    ELECTRONICS: "bg-purple-100 text-purple-700",
    FURNITURE: "bg-amber-100 text-amber-700",
    INTERIOR: "bg-emerald-100 text-emerald-700",
    VEHICLE: "bg-rose-100 text-rose-700",
};

export default function FixedAssetsPage() {
    const { showAlert, showConfirm } = useAlert();
    const [assets, setAssets] = useState<Asset[]>([]);
    const [totals, setTotals] = useState<any>({ cost: 0, accumulated: 0, nbv: 0, monthly: 0 });
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({
        name: "",
        quantity: 1,
        acquisitionCost: 0,
        salvageValue: 0,
        usefulLifeYears: 5,
        acquiredAt: new Date().toISOString().slice(0, 10),
        category: "EQUIPMENT",
        notes: "",
    });

    const load = async () => {
        setLoading(true);
        const res = await fetch("/api/finance/fixed-assets");
        const data = await res.json();
        setAssets(data.assets || []);
        setTotals(data.totals || { cost: 0, accumulated: 0, nbv: 0, monthly: 0 });
        setLoading(false);
    };
    useEffect(() => { load(); }, []);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const res = await fetch("/api/finance/fixed-assets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(form),
        });
        if (!res.ok) {
            const d = await res.json();
            showAlert(d.error || "Gagal menambah aset", { type: "error" });
            return;
        }
        showAlert("Aset ditambahkan", { type: "success" });
        setShowModal(false);
        setForm({ ...form, name: "", acquisitionCost: 0, salvageValue: 0, notes: "" });
        load();
    };

    const handleDelete = async (id: string, name: string) => {
        const ok = await showConfirm(`Hapus "${name}"?`, { title: "Konfirmasi" });
        if (!ok) return;
        const res = await fetch(`/api/finance/fixed-assets?id=${id}`, { method: "DELETE" });
        if (res.ok) { showAlert("Dihapus", { type: "success" }); load(); }
    };

    const [disposeAsset, setDisposeAsset] = useState<Asset | null>(null);
    const [disposeDate, setDisposeDate] = useState(new Date().toISOString().slice(0, 10));
    const [disposeSale, setDisposeSale] = useState(0);
    const [disposeReason, setDisposeReason] = useState("");

    const handleDispose = async () => {
        if (!disposeAsset) return;
        const ok = await showConfirm(
            `Dispose "${disposeAsset.name}"? NBV ~${fmt(disposeAsset.netBookValue)}, sale ${fmt(disposeSale)}, ${disposeSale - disposeAsset.netBookValue >= 0 ? "GAIN" : "LOSS"} ${fmt(Math.abs(disposeSale - disposeAsset.netBookValue))}`,
            { title: "Konfirmasi Disposal" }
        );
        if (!ok) return;
        const res = await fetch("/api/finance/fixed-assets/dispose", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                assetId: disposeAsset.id,
                disposalDate: disposeDate,
                salePrice: disposeSale,
                reason: disposeReason,
            }),
        });
        if (res.ok) {
            const data = await res.json();
            showAlert(`Disposed ${data.assetName}: ${data.gainLoss >= 0 ? "Gain" : "Loss"} ${fmt(Math.abs(data.gainLoss))}`, { type: "success" });
            setDisposeAsset(null);
            setDisposeSale(0);
            setDisposeReason("");
            load();
        } else {
            const err = await res.json();
            showAlert(err.error || "Failed", { type: "error" });
        }
    };

    const grouped = assets.reduce((acc, a) => {
        const cat = a.category || "OTHER";
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push(a);
        return acc;
    }, {} as Record<string, Asset[]>);

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-start mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <Package className="w-6 h-6 text-bbc-primary" /> Fixed Assets
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">Aktiva tetap dengan depresiasi straight-line bulanan</p>
                </div>
                <button onClick={() => setShowModal(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition">
                    <Plus className="w-4 h-4" /> Tambah Aset
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
                <div className="bg-white rounded-xl shadow-md border border-gray-300 p-4">
                    <p className="text-xs text-gray-500">Total Acquisition Cost</p>
                    <p className="text-xl font-bold text-gray-800 mt-1">{fmt(totals.cost)}</p>
                </div>
                <div className="bg-white rounded-xl shadow-md border border-gray-300 p-4">
                    <p className="text-xs text-gray-500">Accumulated Depreciation</p>
                    <p className="text-xl font-bold text-red-600 mt-1">−{fmt(totals.accumulated)}</p>
                </div>
                <div className="bg-white rounded-xl shadow-md border border-gray-300 p-4">
                    <p className="text-xs text-gray-500">Net Book Value</p>
                    <p className="text-xl font-bold text-green-700 mt-1">{fmt(totals.nbv)}</p>
                </div>
                <div className="bg-white rounded-xl shadow-md border border-gray-300 p-4">
                    <p className="text-xs text-gray-500">Total Monthly Depreciation</p>
                    <p className="text-xl font-bold text-amber-700 mt-1">{fmt(totals.monthly)}</p>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-12 text-gray-500">Loading...</div>
            ) : assets.length === 0 ? (
                <div className="text-center py-12 text-gray-500">Belum ada aset terdaftar.</div>
            ) : (
                Object.entries(grouped).map(([cat, items]) => (
                    <div key={cat} className="mb-6 bg-white rounded-xl shadow-md border border-gray-300 overflow-hidden">
                        <div className="px-4 py-3 bg-gray-50 flex items-center justify-between border-b">
                            <span className={`px-2 py-1 text-xs font-bold rounded ${CATEGORY_COLORS[cat] || "bg-gray-100 text-gray-700"}`}>{cat}</span>
                            <span className="text-xs text-gray-500">{items.length} item · NBV {fmt(items.reduce((s, i) => s + i.netBookValue, 0))}</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs text-gray-500">
                                    <tr>
                                        <th className="px-3 py-2 text-left font-medium">Nama</th>
                                        <th className="px-3 py-2 text-center font-medium">Qty</th>
                                        <th className="px-3 py-2 text-right font-medium">Cost</th>
                                        <th className="px-3 py-2 text-center font-medium">Life</th>
                                        <th className="px-3 py-2 text-right font-medium">Salvage</th>
                                        <th className="px-3 py-2 text-right font-medium">Monthly Dep</th>
                                        <th className="px-3 py-2 text-right font-medium">Accumulated</th>
                                        <th className="px-3 py-2 text-right font-medium">NBV</th>
                                        <th className="px-3 py-2"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {items.map(a => (
                                        <tr key={a.id} className="hover:bg-gray-50">
                                            <td className="px-3 py-2 font-medium text-gray-800">{a.name}</td>
                                            <td className="px-3 py-2 text-center">{a.quantity}</td>
                                            <td className="px-3 py-2 text-right text-gray-700">{fmt(a.acquisitionCost)}</td>
                                            <td className="px-3 py-2 text-center text-xs text-gray-500">{a.usefulLifeYears}y · {a.monthsElapsed}/{a.monthsTotal}m</td>
                                            <td className="px-3 py-2 text-right text-gray-500">{fmt(a.salvageValue)}</td>
                                            <td className="px-3 py-2 text-right text-amber-700">{fmt(a.monthlyDep)}</td>
                                            <td className="px-3 py-2 text-right text-red-600">−{fmt(a.accumulatedDep)}</td>
                                            <td className="px-3 py-2 text-right font-bold text-green-700">{fmt(a.netBookValue)}</td>
                                            <td className="px-3 py-2">
                                                <div className="flex gap-1 justify-end">
                                                    <button
                                                        onClick={() => { setDisposeAsset(a); setDisposeDate(new Date().toISOString().slice(0, 10)); setDisposeSale(0); setDisposeReason(""); }}
                                                        title="Dispose / Write-off"
                                                        className="text-amber-600 hover:bg-amber-50 p-1 rounded"
                                                    >
                                                        <ArrowDownToLine className="w-4 h-4" />
                                                    </button>
                                                    <button onClick={() => handleDelete(a.id, a.name)} className="text-red-500 hover:bg-red-50 p-1 rounded">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ))
            )}

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-auto">
                        <div className="flex justify-between items-center p-5 border-b">
                            <h2 className="font-bold text-lg">Tambah Fixed Asset</h2>
                            <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
                        </div>
                        <form onSubmit={handleAdd} className="p-5 space-y-3">
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Nama Aset</label>
                                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Qty</label>
                                    <input type="number" min="1" value={form.quantity} onChange={e => setForm({ ...form, quantity: Number(e.target.value) })}
                                        className="w-full border rounded-lg px-3 py-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Kategori</label>
                                    <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                                        className="w-full border rounded-lg px-3 py-2 text-sm">
                                        <option value="EQUIPMENT">Equipment</option>
                                        <option value="ELECTRONICS">Electronics</option>
                                        <option value="FURNITURE">Furniture</option>
                                        <option value="INTERIOR">Interior</option>
                                        <option value="VEHICLE">Vehicle</option>
                                        <option value="OTHER">Other</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Acquisition Cost (Rp)</label>
                                <input type="number" required min="0" value={form.acquisitionCost} onChange={e => setForm({ ...form, acquisitionCost: Number(e.target.value) })}
                                    className="w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Salvage Value (Rp)</label>
                                    <input type="number" min="0" value={form.salvageValue} onChange={e => setForm({ ...form, salvageValue: Number(e.target.value) })}
                                        className="w-full border rounded-lg px-3 py-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Useful Life (tahun)</label>
                                    <input type="number" required min="1" value={form.usefulLifeYears} onChange={e => setForm({ ...form, usefulLifeYears: Number(e.target.value) })}
                                        className="w-full border rounded-lg px-3 py-2 text-sm" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Tanggal Akuisisi</label>
                                <input type="date" required value={form.acquiredAt} onChange={e => setForm({ ...form, acquiredAt: e.target.value })}
                                    className="w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Catatan (opsional)</label>
                                <textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                                    className="w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border rounded-lg py-2 text-sm font-medium text-gray-600 hover:bg-gray-50">Batal</button>
                                <button type="submit" className="flex-1 bg-bbc-primary text-white rounded-lg py-2 text-sm font-bold hover:bg-bbc-primary/90">Simpan</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Disposal Modal */}
            {disposeAsset && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-auto">
                        <div className="flex justify-between items-center p-5 border-b">
                            <h2 className="font-bold text-lg flex items-center gap-2">
                                <ArrowDownToLine className="w-5 h-5 text-amber-600" /> Dispose / Write-off
                            </h2>
                            <button onClick={() => setDisposeAsset(null)}><X className="w-5 h-5 text-gray-400" /></button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
                                <p className="font-bold text-gray-900">{disposeAsset.name}</p>
                                <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                                    <div><span className="text-gray-500">Cost:</span> <span className="font-mono font-bold">{fmt(disposeAsset.acquisitionCost)}</span></div>
                                    <div><span className="text-gray-500">Acc Dep:</span> <span className="font-mono">−{fmt(disposeAsset.accumulatedDep)}</span></div>
                                    <div className="col-span-2 mt-1"><span className="text-gray-500">NBV (current):</span> <span className="font-mono font-bold text-green-700">{fmt(disposeAsset.netBookValue)}</span></div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Tanggal Disposal</label>
                                <input
                                    type="date"
                                    value={disposeDate}
                                    onChange={e => setDisposeDate(e.target.value)}
                                    className="w-full border rounded-lg p-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Sale Price (kosong = write-off)</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={disposeSale || ""}
                                    onChange={e => setDisposeSale(Number(e.target.value) || 0)}
                                    placeholder="0"
                                    className="w-full border rounded-lg p-2 text-sm font-mono"
                                />
                                {disposeSale > 0 && (
                                    <p className="text-xs mt-1 font-semibold {disposeSale - disposeAsset.netBookValue >= 0 ? 'text-green-700' : 'text-red-600'}">
                                        {disposeSale - disposeAsset.netBookValue >= 0 ? "Gain" : "Loss"}: {fmt(Math.abs(disposeSale - disposeAsset.netBookValue))}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Reason (opsional)</label>
                                <textarea
                                    value={disposeReason}
                                    onChange={e => setDisposeReason(e.target.value)}
                                    rows={2}
                                    placeholder="Misal: rusak, dijual ke X, dipindah ke cabang..."
                                    className="w-full border rounded-lg p-2 text-sm"
                                />
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setDisposeAsset(null)} className="flex-1 border rounded-lg py-2 text-sm font-medium text-gray-600 hover:bg-gray-50">Batal</button>
                                <button type="button" onClick={handleDispose} className="flex-1 bg-amber-600 text-white rounded-lg py-2 text-sm font-bold hover:bg-amber-700">Dispose</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
