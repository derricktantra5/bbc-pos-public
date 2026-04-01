"use client";

import { useState, useEffect, useCallback } from "react";
import { Trash2, RotateCcw, AlertTriangle } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type TrashItem = {
    id: string;
    label: string;
    deletedAt: string;
    type: string;
};

type TrashData = Record<string, TrashItem[]>;

const TABS: { key: string; label: string }[] = [
    { key: "product", label: "Produk" },
    { key: "supplier", label: "Supplier" },
    { key: "employee", label: "Karyawan" },
    { key: "inventory", label: "Bahan Baku" },
    { key: "expense", label: "Pengeluaran" },
    { key: "category", label: "Kategori" },
    { key: "modifier", label: "Modifier" },
    { key: "promo", label: "Promo" },
    { key: "coa", label: "COA" },
    { key: "purchase-order", label: "Purchase Order" },
    { key: "cash-advance", label: "Kasbon" },
];

export default function TrashPage() {
    const [data, setData] = useState<TrashData>({});
    const [activeTab, setActiveTab] = useState("product");
    const [isLoading, setIsLoading] = useState(true);
    const { showAlert, showConfirm } = useAlert();

    const fetchTrash = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/trash");
            const json = await res.json();
            setData(json);
        } catch {
            showAlert("Gagal memuat trash bin.");
        } finally {
            setIsLoading(false);
        }
    }, [showAlert]);

    useEffect(() => {
        fetchTrash();
    }, [fetchTrash]);

    const handleRestore = async (item: TrashItem) => {
        const ok = await showConfirm(`Restore "${item.label}"?`);
        if (!ok) return;
        const res = await fetch(`/api/trash/${item.type}/${item.id}`, { method: "POST" });
        if (res.ok) {
            showAlert(`"${item.label}" berhasil direstore.`);
            fetchTrash();
        } else {
            const d = await res.json();
            showAlert(d.error || "Gagal restore.");
        }
    };

    const handleDeleteForever = async (item: TrashItem) => {
        const ok = await showConfirm(`Hapus permanen "${item.label}"? Data tidak bisa dikembalikan.`);
        if (!ok) return;
        const res = await fetch(`/api/trash/${item.type}/${item.id}`, { method: "DELETE" });
        if (res.ok) {
            showAlert(`"${item.label}" telah dihapus permanen.`);
            fetchTrash();
        } else {
            const d = await res.json();
            showAlert(d.error || "Gagal hapus permanen.");
        }
    };

    const currentItems = data[activeTab] ?? [];
    const totalItems = Object.values(data).reduce((sum, arr) => sum + arr.length, 0);

    return (
        <div className="p-6 max-w-5xl mx-auto">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                    <Trash2 className="w-6 h-6 text-gray-500" />
                    Trash Bin
                </h1>
                <p className="text-sm text-gray-500 mt-1">
                    {totalItems} item terhapus · Restore atau hapus permanen
                </p>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-1 mb-4 border-b border-gray-200">
                {TABS.map((tab) => {
                    const count = (data[tab.key] ?? []).length;
                    return (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`px-3 py-2 text-sm font-medium rounded-t-lg transition-colors relative
                                ${activeTab === tab.key
                                    ? "bg-white border border-b-white border-gray-200 text-bbc-primary -mb-px"
                                    : "text-gray-500 hover:text-gray-700"
                                }`}
                        >
                            {tab.label}
                            {count > 0 && (
                                <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 text-[10px] font-bold bg-red-500 text-white rounded-full">
                                    {count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl shadow-md border border-gray-300 overflow-hidden">
                {isLoading ? (
                    <div className="py-16 text-center text-gray-400 text-sm">Memuat...</div>
                ) : currentItems.length === 0 ? (
                    <div className="py-16 text-center text-gray-400 text-sm">
                        Tidak ada item terhapus di kategori ini.
                    </div>
                ) : (
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-4 py-3 text-left font-semibold text-gray-600">Nama / Label</th>
                                <th className="px-4 py-3 text-left font-semibold text-gray-600">Dihapus</th>
                                <th className="px-4 py-3 text-right font-semibold text-gray-600">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {currentItems.map((item) => (
                                <tr key={item.id} className="hover:bg-gray-50">
                                    <td className="px-4 py-3 text-gray-800">{item.label}</td>
                                    <td className="px-4 py-3 text-gray-400 text-xs">
                                        {new Date(item.deletedAt).toLocaleString("id-ID", {
                                            day: "2-digit", month: "short", year: "numeric",
                                            hour: "2-digit", minute: "2-digit"
                                        })}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex gap-2 justify-end">
                                            <button
                                                onClick={() => handleRestore(item)}
                                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-green-700 bg-green-50 hover:bg-green-100 rounded-lg border border-green-200 transition-colors"
                                            >
                                                <RotateCcw className="w-3.5 h-3.5" />
                                                Restore
                                            </button>
                                            <button
                                                onClick={() => handleDeleteForever(item)}
                                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition-colors"
                                            >
                                                <AlertTriangle className="w-3.5 h-3.5" />
                                                Hapus Permanen
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
