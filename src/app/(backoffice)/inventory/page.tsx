"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, Edit2, Trash2, FlaskConical , Search, Download } from "lucide-react";
import InventoryItemFormModal, { InventoryItemFormData } from "@/components/InventoryItemFormModal";
import { useAlert } from "@/components/ui/AlertContext";

export default function InventoryPage() {
    const [items, setItems] = useState<InventoryItemFormData[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    
    const filteredData = items.filter((item: any) => {
        const matchesSearch = Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        );
        const matchesStatus = statusFilter === "ALL" || item.type === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selected, setSelected] = useState<InventoryItemFormData | null>(null);
    const { showConfirm, showAlert } = useAlert();

    const fetchItems = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/inventory");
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
            if (res.ok) {
                showAlert("Item deleted successfully", { type: "success" });
                fetchItems();
            } else {
                showAlert("Failed to delete item", { type: "error" });
            }
        } catch (error) {
            showAlert("Failed to delete item", { type: "error" });
        }
    };

    const TYPE_COLORS: Record<string, string> = {
        INGREDIENT: "bg-orange-100 text-orange-700",
        SUPPLY: "bg-blue-100 text-bbc-primary",
        DIRECT_SELL: "bg-green-100 text-green-700",
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Inventory Items</h1>
                    <p className="text-gray-600 mt-1">Manage raw materials, supplies, and direct-sell products.</p>
                </div>
                <button onClick={() => { setSelected(null); setIsModalOpen(true); }} className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150">
                    <Plus className="w-5 h-5" /> Add Item
                </button>
            </div>

            
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-md p-4 rounded-xl shadow-sm border border-white/50">
        <div className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input 
                    type="text" 
                    placeholder="Search..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                />
            </div>
            <select 
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50 bg-white"
            >
                <option value="ALL">All Types</option>
                <option value="INGREDIENT">Ingredient</option>
                <option value="SUPPLY">Supply</option>
                <option value="DIRECT_SELL">Direct Sell</option>
            </select>
        </div>
        <button 
            onClick={() => downloadCSV(filteredData, "items_export.csv")}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
        >
            <Download className="w-4 h-4" />
            Export CSV
        </button>
      </div>

      <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden">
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
                                <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <th className="px-6 py-4 font-bold">Name</th>
                                    <th className="px-6 py-4 font-bold">Type</th>
                                    <th className="px-6 py-4 font-bold">Unit</th>
                                    <th className="px-6 py-4 font-bold text-right">Min Stock</th>
                                    <th className="px-6 py-4 font-bold text-right">Avg Cost</th>
                                    <th className="px-6 py-4 font-bold text-right">Fixed COGS</th>
                                    <th className="px-6 py-4 text-center font-bold text-gray-400">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {filteredData.map((item) => (
                                    <tr key={item.id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4 font-bold text-gray-900">{item.name}</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-3 py-1 text-xs font-bold rounded-full border ${
                                                item.type === 'INGREDIENT' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                item.type === 'SUPPLY' ? 'bg-blue-50 text-bbc-primary border-blue-200' :
                                                'bg-green-50 text-green-700 border-green-200'
                                            }`}>
                                                {item.type}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600 font-medium">{item.unit}</td>
                                        <td className="px-6 py-4 text-right text-gray-600 font-medium">{item.minStock}</td>
                                        <td className="px-6 py-4 text-right font-semibold text-gray-800">Rp {item.averageCost.toLocaleString("id-ID")}</td>
                                        <td className="px-6 py-4 text-right font-semibold text-gray-800">
                                            {item.type === "DIRECT_SELL" && item.fixedCogs ? `Rp ${item.fixedCogs.toLocaleString("id-ID")}` : "-"}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => { setSelected(item); setIsModalOpen(true); }} className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors">
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => handleDelete(item.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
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
