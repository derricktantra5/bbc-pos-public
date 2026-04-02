"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import {
    Plus, Edit2, Trash2, FlaskConical, Search, Download,
    AlertTriangle, ChevronDown, ChevronRight, Package, Truck, Store,
} from "lucide-react";
import InventoryItemFormModal, { InventoryItemFormData } from "@/components/InventoryItemFormModal";
import { useAlert } from "@/components/ui/AlertContext";

interface StockWithLocation {
    id: string;
    quantity: number;
    bufferLimit: number;
    location: { id: string; name: string; type: string };
}

interface InventoryItemWithStock extends Omit<InventoryItemFormData, "deliveryTarget"> {
    stocks: StockWithLocation[];
    supplier?: { id: string; name: string } | null;
    unitsPerPkg?: number;
    deliveryTarget?: string;
    defaultSource?: string;
}

const TYPE_COLORS: Record<string, string> = {
    INGREDIENT:    "bg-orange-50 text-orange-700 border-orange-200",
    SEMI_FINISHED: "bg-purple-50 text-purple-700 border-purple-200",
    SUPPLY:        "bg-blue-50 text-bbc-primary border-blue-200",
    PASTRY:        "bg-pink-50 text-pink-700 border-pink-200",
};

export default function InventoryPage() {
    const [items, setItems]           = useState<InventoryItemWithStock[]>([]);
    const [loading, setLoading]       = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selected, setSelected]     = useState<InventoryItemFormData | null>(null);
    const { showConfirm, showAlert }  = useAlert();

    const filteredData = items.filter((item: any) => {
        const matchesSearch = Object.values(item).some(val =>
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        );
        const matchesStatus = statusFilter === "ALL" || item.type === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const getStock = (item: InventoryItemWithStock, locType: "CAFE" | "WAREHOUSE") =>
        item.stocks?.find(s => s.location.type === locType);

    const fetchItems = async () => {
        setLoading(true);
        try {
            const res  = await fetch("/api/inventory");
            const data = await res.json();
            setItems(data);
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    useEffect(() => { fetchItems(); }, []);

    const handleDelete = async (id: string | undefined) => {
        if (!id) return;
        const confirmed = await showConfirm("Delete this item?", { destructive: true });
        if (!confirmed) return;
        try {
            const res = await fetch(`/api/inventory/${id}`, { method: "DELETE" });
            if (res.ok) { showAlert("Item deleted successfully", { type: "success" }); fetchItems(); }
            else         { showAlert("Failed to delete item",      { type: "error" }); }
        } catch { showAlert("Failed to delete item", { type: "error" }); }
    };

    const toggleExpand = (id: string) =>
        setExpandedId(prev => (prev === id ? null : id));

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Inventory Items</h1>
                    <p className="text-gray-600 mt-1">Manage raw materials, supplies, and direct-sell products.</p>
                </div>
                <button
                    onClick={() => { setSelected(null); setIsModalOpen(true); }}
                    className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150"
                >
                    <Plus className="w-5 h-5" /> Add Item
                </button>
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-md p-4 rounded-xl shadow-sm border border-white/50">
                <div className="flex gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50 bg-white"
                    >
                        <option value="ALL">All Types</option>
                        <option value="INGREDIENT">Ingredient</option>
                        <option value="SEMI_FINISHED">Semi-Finished</option>
                        <option value="SUPPLY">Supply</option>
                        <option value="PASTRY">Pastry</option>
                    </select>
                </div>
                <button
                    onClick={() => downloadCSV(filteredData, "items_export.csv")}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
                >
                    <Download className="w-4 h-4" /> Export CSV
                </button>
            </div>

            {/* Table */}
            <div className="bg-white ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-gray-500 font-medium">Loading items...</div>
                ) : items.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <FlaskConical className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">No inventory items yet</p>
                        <p className="text-sm mt-1">Click &quot;Add Item&quot; to create your first ingredient.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <th className="px-4 py-4 w-8" />
                                    <th className="px-4 py-4">Name</th>
                                    <th className="px-4 py-4">Type</th>
                                    <th className="px-4 py-4">Unit</th>
                                    <th className="px-4 py-4 text-right">Buffer</th>
                                    <th className="px-4 py-4 text-right">Stock Cafe</th>
                                    <th className="px-4 py-4 text-right">Stock Gudang</th>
                                    <th className="px-4 py-4 text-right">Harga /Unit Beli</th>
                                    <th className="px-4 py-4 text-center text-gray-400">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {filteredData.map((item) => {
                                    const cafeStock      = getStock(item, "CAFE");
                                    const warehouseStock = getStock(item, "WAREHOUSE");
                                    const cafeLow        = cafeStock      && cafeStock.bufferLimit      > 0 && cafeStock.quantity      < cafeStock.bufferLimit;
                                    const whLow          = warehouseStock && warehouseStock.bufferLimit > 0 && warehouseStock.quantity  < warehouseStock.bufferLimit;
                                    const isExpanded     = expandedId === item.id;

                                    const unitsPerPkg  = (item as any).unitsPerPkg  ?? 1;
                                    const cafeValue    = cafeStock      ? Math.round(cafeStock.quantity      * item.averageCost * unitsPerPkg) : 0;
                                    const whValue      = warehouseStock ? Math.round(warehouseStock.quantity * item.averageCost * unitsPerPkg) : 0;

                                    return (
                                        <React.Fragment key={item.id}>
                                            {/* Main row */}
                                            <tr
                                                className={`hover:bg-gray-50 transition-colors cursor-pointer ${isExpanded ? "bg-bbc-primary/5" : ""}`}
                                                onClick={() => toggleExpand(item.id!)}
                                            >
                                                <td className="px-4 py-4 text-gray-400">
                                                    {isExpanded
                                                        ? <ChevronDown className="w-4 h-4 text-bbc-primary" />
                                                        : <ChevronRight className="w-4 h-4" />}
                                                </td>
                                                <td className="px-4 py-4 font-bold text-gray-900">{item.name}</td>
                                                <td className="px-4 py-4">
                                                    <span className={`px-2 py-1 text-xs font-bold rounded-full border ${TYPE_COLORS[item.type] ?? "bg-gray-100 text-gray-600 border-gray-200"}`}>
                                                        {item.type}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-4 text-gray-600 font-medium">{item.unit}</td>
                                                <td className="px-4 py-4 text-right text-gray-500 font-medium">{item.minStock ?? 0}</td>
                                                <td className="px-4 py-4 text-right">
                                                    {cafeStock ? (
                                                        <span className={`font-bold inline-flex items-center gap-1 ${cafeLow ? "text-red-600" : "text-gray-800"}`}>
                                                            {cafeLow && <AlertTriangle className="w-3 h-3" />}
                                                            {cafeStock.quantity}
                                                        </span>
                                                    ) : <span className="text-gray-300">—</span>}
                                                </td>
                                                <td className="px-4 py-4 text-right">
                                                    {warehouseStock ? (
                                                        <span className={`font-bold inline-flex items-center gap-1 ${whLow ? "text-red-600" : "text-gray-800"}`}>
                                                            {whLow && <AlertTriangle className="w-3 h-3" />}
                                                            {warehouseStock.quantity}
                                                        </span>
                                                    ) : <span className="text-gray-300">—</span>}
                                                </td>
                                                <td className="px-4 py-4 text-right font-semibold text-gray-800">
                                                    Rp {Math.round(item.averageCost * unitsPerPkg).toLocaleString("id-ID")}
                                                    <span className="text-xs font-normal text-gray-400 ml-0.5">/{(item as any).purchaseUnit ?? item.unit}</span>
                                                </td>
                                                <td className="px-4 py-4" onClick={e => e.stopPropagation()}>
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => { setSelected({ ...item, deliveryTarget: item.deliveryTarget ?? "WAREHOUSE" }); setIsModalOpen(true); }}
                                                            className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(item.id)}
                                                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>

                                            {/* Expanded detail row */}
                                            {isExpanded && (
                                                <tr className="bg-bbc-primary/5">
                                                    <td />
                                                    <td colSpan={8} className="px-4 pb-5 pt-2">
                                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">

                                                            {/* Stock Cafe */}
                                                            <div className="bg-white rounded-lg border border-gray-200 p-3">
                                                                <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
                                                                    <Store className="w-3.5 h-3.5" /> Cafe — {cafeStock?.location.name ?? "—"}
                                                                </div>
                                                                <div className={`text-xl font-bold ${cafeLow ? "text-red-600" : "text-gray-800"}`}>
                                                                    {cafeStock ? cafeStock.quantity : "—"} <span className="text-sm font-normal text-gray-500">{(item as any).purchaseUnit ?? item.unit}</span>
                                                                </div>
                                                                <div className="text-xs text-gray-400 mt-1">
                                                                    Buffer: {cafeStock?.bufferLimit ?? 0} {(item as any).purchaseUnit ?? item.unit}
                                                                </div>
                                                                <div className="text-xs text-gray-500 mt-1 font-semibold">
                                                                    Nilai: Rp {cafeValue.toLocaleString("id-ID")}
                                                                </div>
                                                            </div>

                                                            {/* Stock Gudang */}
                                                            <div className="bg-white rounded-lg border border-gray-200 p-3">
                                                                <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
                                                                    <Package className="w-3.5 h-3.5" /> Gudang — {warehouseStock?.location.name ?? "—"}
                                                                </div>
                                                                <div className={`text-xl font-bold ${whLow ? "text-red-600" : "text-gray-800"}`}>
                                                                    {warehouseStock ? warehouseStock.quantity : "—"} <span className="text-sm font-normal text-gray-500">{(item as any).purchaseUnit ?? item.unit}</span>
                                                                </div>
                                                                <div className="text-xs text-gray-400 mt-1">
                                                                    Buffer: {warehouseStock?.bufferLimit ?? 0} {(item as any).purchaseUnit ?? item.unit}
                                                                </div>
                                                                <div className="text-xs text-gray-500 mt-1 font-semibold">
                                                                    Nilai: Rp {whValue.toLocaleString("id-ID")}
                                                                </div>
                                                            </div>

                                                            {/* Harga & Konversi */}
                                                            <div className="bg-white rounded-lg border border-gray-200 p-3">
                                                                <div className="text-xs text-gray-500 mb-2 font-medium">Harga & Konversi</div>
                                                                <div className="space-y-1 text-sm">
                                                                    <div className="flex justify-between">
                                                                        <span className="text-gray-500">Avg Cost / {item.unit}</span>
                                                                        <span className="font-semibold">Rp {item.averageCost.toLocaleString("id-ID")}</span>
                                                                    </div>
                                                                    {(item as any).purchaseUnit && (
                                                                        <div className="flex justify-between">
                                                                            <span className="text-gray-500">{item.unit} per {(item as any).purchaseUnit}</span>
                                                                            <span className="font-semibold">{unitsPerPkg.toLocaleString("id-ID")}</span>
                                                                        </div>
                                                                    )}
                                                                    <div className="flex justify-between border-t pt-1 mt-1">
                                                                        <span className="text-gray-500">Harga / {(item as any).purchaseUnit ?? item.unit}</span>
                                                                        <span className="font-bold text-bbc-primary">
                                                                            Rp {Math.round(item.averageCost * unitsPerPkg).toLocaleString("id-ID")}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Info */}
                                                            <div className="bg-white rounded-lg border border-gray-200 p-3">
                                                                <div className="text-xs text-gray-500 mb-2 font-medium">Info</div>
                                                                <div className="space-y-1 text-sm">
                                                                    <div className="flex justify-between">
                                                                        <span className="text-gray-500">Supplier</span>
                                                                        <span className="font-semibold text-gray-800 text-right">
                                                                            {(item as any).supplier?.name ?? <span className="text-gray-300">—</span>}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex justify-between">
                                                                        <span className="text-gray-500">Kirim ke</span>
                                                                        <span className="inline-flex items-center gap-1 font-semibold">
                                                                            {(item as any).deliveryTarget === "CAFE"
                                                                                ? <><Store className="w-3 h-3 text-green-500" /> Cafe</>
                                                                                : <><Truck className="w-3 h-3 text-blue-500" /> Gudang</>}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex justify-between items-center">
                                                                        <span className="text-gray-500">Source</span>
                                                                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                                                            (item as any).defaultSource === "INTERNAL"
                                                                                ? "bg-purple-50 text-purple-700"
                                                                                : "bg-green-50 text-green-700"
                                                                        }`}>
                                                                            {(item as any).defaultSource === "INTERNAL" ? "In-House" : "Supplier"}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex justify-between">
                                                                        <span className="text-gray-500">Total Nilai</span>
                                                                        <span className="font-bold text-orange-600">
                                                                            Rp {(cafeValue + whValue).toLocaleString("id-ID")}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <InventoryItemFormModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                initialData={selected}
                onSaved={fetchItems}
            />
        </div>
    );
}
