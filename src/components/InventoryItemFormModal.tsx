"use client";

import React, { useState, useEffect } from "react";
import { X, RefreshCw } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export interface InventoryItemFormData {
    id?: string;
    name: string;
    type: string;
    unit: string;           // Recipe unit: gram (universal), pcs, shot, serving — 1ml = 1gram
    purchaseUnit?: string;  // Purchase/counting unit: BOTTLE, KG, GALON, BAG, PACK... null = same as unit
    averageCost: number;    // Cost per recipe unit (Rp/gram or Rp/pcs)
    fixedCogs: number;
    minStock: number;
    defaultSource?: string;
    deliveryTarget: string;
}

interface InventoryItemFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSaved: () => void;
    initialData?: InventoryItemFormData | null;
}

// gram = universal base unit for all solids & liquids (1ml ≈ 1gram)
// pcs = countable items (cups, tea bags, yakult)
// shot = espresso operational unit (SEMI_FINISHED)
// serving = batch output unit (SEMI_FINISHED)
const RECIPE_UNIT_OPTIONS = ["gram", "pcs", "shot", "serving"];
const PURCHASE_UNIT_OPTIONS = [
    { value: "", label: "— Sama dengan unit resep —" },
    { value: "GALON", label: "GALON" },
    { value: "BOTTLE", label: "BOTTLE" },
    { value: "KG", label: "KG" },
    { value: "BOX", label: "BOX" },
    { value: "BAG", label: "BAG" },
    { value: "PACK", label: "PACK" },
    { value: "POUCH", label: "POUCH" },
    { value: "CAN", label: "CAN" },
    { value: "ROLL", label: "ROLL" },
    { value: "PCS", label: "PCS" },
    { value: "KARUNG", label: "KARUNG" },
];
const TYPE_OPTIONS = [
    { value: "INGREDIENT", label: "INGREDIENT — Bahan Baku" },
    { value: "SEMI_FINISHED", label: "SEMI_FINISHED — Barang Setengah Jadi" },
    { value: "SUPPLY", label: "SUPPLY — Packaging / Perlengkapan" },
    { value: "PASTRY", label: "PASTRY — Kue / Makanan Siap Jual" },
];

export default function InventoryItemFormModal({ isOpen, onClose, onSaved, initialData }: InventoryItemFormModalProps) {
    const [formData, setFormData] = useState<InventoryItemFormData>({
        name: "", type: "INGREDIENT", unit: "gram", purchaseUnit: "", averageCost: 0, fixedCogs: 0, minStock: 0, deliveryTarget: "WAREHOUSE"
    });
    const [loading, setLoading] = useState(false);
    const [pullingCost, setPullingCost] = useState(false);
    const { showAlert } = useAlert();

    const pullLastPoCost = async () => {
        if (!formData.id) return;
        setPullingCost(true);
        try {
            const res = await fetch(`/api/inventory/last-po-cost?itemId=${formData.id}`);
            const data = await res.json();
            if (data.unitPrice != null) {
                setFormData(prev => ({ ...prev, averageCost: data.unitPrice }));
                showAlert(`Harga diambil dari PO terakhir: Rp ${data.unitPrice.toLocaleString("id-ID")}`, { type: "success" });
            } else {
                showAlert("Belum ada PO untuk item ini.", { type: "warning" });
            }
        } catch {
            showAlert("Gagal mengambil data PO.", { type: "error" });
        } finally {
            setPullingCost(false);
        }
    };

    useEffect(() => {
        if (initialData) {
            setFormData({
                ...initialData,
                minStock: initialData.minStock ?? 0,
                fixedCogs: initialData.fixedCogs ?? 0,
                deliveryTarget: (initialData as any).deliveryTarget ?? "WAREHOUSE",
                purchaseUnit: (initialData as any).purchaseUnit ?? "",
            });
        } else {
            setFormData({ name: "", type: "INGREDIENT", unit: "gram", purchaseUnit: "", averageCost: 0, fixedCogs: 0, minStock: 0, deliveryTarget: "WAREHOUSE" });
        }
    }, [initialData, isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: (name === "averageCost" || name === "minStock" || name === "fixedCogs") ? Number(value) : value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const url = formData.id ? `/api/inventory/${formData.id}` : "/api/inventory";
            const method = formData.id ? "PUT" : "POST";
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...formData,
                    purchaseUnit: formData.purchaseUnit || null, // send null if empty (= same as unit)
                }),
            });
            if (!res.ok) throw new Error("Failed to save");
            onSaved();
            onClose();
        } catch {
            showAlert("Error saving inventory item", { type: "error", title: "Save Failed" });
        } finally {
            setLoading(false);
        }
    };

    const hasPurchaseUnit = !!formData.purchaseUnit;

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white bg-texture-light rounded-xl shadow-lg border border-gray-300 w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6 border-b border-gray-200 pb-4">
                    <h2 className="font-open-sauce font-bold text-xl text-bbc-primary">
                        {formData.id ? "Edit Inventory Item" : "Add Inventory Item"}
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Item Name</label>
                        <input required type="text" name="name" value={formData.name} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Type</label>
                        <select required name="type" value={formData.type} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary bg-white">
                            {TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Tujuan PO (Delivery Target)</label>
                        <select required name="deliveryTarget" value={formData.deliveryTarget} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary bg-white">
                            <option value="WAREHOUSE">🏭 Gudang (Five Grams) — default</option>
                            <option value="CAFE">☕ Langsung ke Cafe</option>
                        </select>
                        <p className="text-xs text-gray-400 mt-1">Di mana PO untuk item ini diterima?</p>
                    </div>

                    {/* Unit pair */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">
                                Unit Resep
                                <span className="ml-1 text-xs font-normal text-gray-400">(untuk COGS & resep)</span>
                            </label>
                            <select required name="unit" value={formData.unit} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary bg-white">
                                {RECIPE_UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">
                                Unit Beli
                                <span className="ml-1 text-xs font-normal text-gray-400">(PO, opname, stok)</span>
                            </label>
                            <select name="purchaseUnit" value={formData.purchaseUnit ?? ""} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary bg-white">
                                {PURCHASE_UNIT_OPTIONS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* unitsPerPkg — only shown when purchaseUnit is set */}
                    {hasPurchaseUnit && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                            <label className="block text-sm font-semibold text-gray-700 mb-1">
                                Konversi: berapa <span className="text-bbc-primary">{formData.unit}</span> per <span className="text-bbc-primary">{formData.purchaseUnit}</span>?
                            </label>
                            <input
                                type="number"
                                name="unitsPerPkg"
                                value={(formData as any).unitsPerPkg || ""}
                                onChange={handleChange}
                                min="0.001"
                                step="any"
                                placeholder="mis. 700 (ml per BOTTLE)"
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                            />
                            <p className="text-xs text-gray-400 mt-1">
                                Digunakan untuk konversi stok saat checkout & harga per unit beli.
                            </p>
                        </div>
                    )}

                    {/* caseSize — items per case/dus (e.g. 6 PCS per DUS for milk) */}
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            Case Size — items per DUS / pack besar
                        </label>
                        <input
                            type="number"
                            name="caseSize"
                            value={(formData as any).caseSize || 1}
                            onChange={handleChange}
                            min="1"
                            step="1"
                            placeholder="1 = no DUS tier; 6 = 1 DUS = 6 unit"
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                        />
                        <p className="text-xs text-gray-400 mt-1">
                            Kalau barang datang per DUS (mis. susu 1 dus = 6 botol), set 6.
                            Receive page akan show toggle DUS / {formData.purchaseUnit || formData.unit} otomatis.
                        </p>
                    </div>

                    {/* Avg Cost */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            Avg Cost (Rp / {formData.unit})
                        </label>
                        <div className="flex gap-2">
                            <input type="number" name="averageCost" value={formData.averageCost === 0 ? "" : formData.averageCost} onChange={handleChange} min="0" className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                            {formData.id && (
                                <button
                                    type="button"
                                    onClick={pullLastPoCost}
                                    disabled={pullingCost}
                                    title="Ambil dari PO terakhir"
                                    className="px-2 py-2 border border-gray-300 rounded-lg text-gray-500 hover:text-bbc-primary hover:border-bbc-primary transition-colors disabled:opacity-50"
                                >
                                    <RefreshCw className={`w-4 h-4 ${pullingCost ? "animate-spin" : ""}`} />
                                </button>
                            )}
                        </div>
                        {hasPurchaseUnit && (formData as any).unitsPerPkg > 0 && (
                            <p className="text-xs text-blue-600 mt-1 font-medium">
                                = Rp {Math.round(formData.averageCost * ((formData as any).unitsPerPkg || 1)).toLocaleString("id-ID")} per {formData.purchaseUnit}
                            </p>
                        )}
                        {formData.id && <p className="text-[10px] text-gray-400 mt-1">Klik 🔄 untuk isi otomatis dari PO terakhir.</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Batas Minimum Stok (Alert)</label>
                        <input type="number" name="minStock" value={formData.minStock === 0 ? "" : formData.minStock} onChange={handleChange} min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" placeholder="Kosongkan jika tidak ada" />
                        <p className="text-xs text-gray-500 mt-1">Sistem akan kirim WhatsApp jika stok turun di bawah batas ini.</p>
                    </div>
                    <div className="pt-4 flex justify-end gap-3 border-t border-gray-200 mt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg font-bold shadow-sm hover:bg-gray-50 active:scale-95 transition-all duration-150">Cancel</button>
                        <button type="submit" disabled={loading} className="px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50">
                            {loading ? "Saving..." : "Save Item"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
