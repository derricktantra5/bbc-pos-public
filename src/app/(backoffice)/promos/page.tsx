"use client";

import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Search } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type Promo = {
    id: string;
    name: string;
    scope: "GLOBAL" | "CATEGORY" | "ITEM";
    type: "PERCENTAGE" | "FLAT";
    value: number;
    targetIds: string | null;
    isActive: boolean;
};

type Product = { id: string; name: string; categoryId?: string };
type Category = { id: string; name: string };

export default function PromosPage() {
    const [promos, setPromos] = useState<Promo[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPromo, setEditingPromo] = useState<Promo | null>(null);
    const [searchQuery, setSearchQuery] = useState("");

    // Form states
    const [name, setName] = useState("");
    const [scope, setScope] = useState<"GLOBAL" | "CATEGORY" | "ITEM">("GLOBAL");
    const [type, setType] = useState<"PERCENTAGE" | "FLAT">("PERCENTAGE");
    const [value, setValue] = useState("");
    const [isActive, setIsActive] = useState(true);
    const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>([]);

    const { showAlert, showConfirm } = useAlert();

    useEffect(() => {
        fetchPromos();
        fetch("/api/products").then(r => r.json()).then(setProducts).catch(console.error);
        fetch("/api/categories").then(r => r.json()).then(setCategories).catch(console.error);
    }, []);

    const fetchPromos = async () => {
        try {
            const res = await fetch("/api/promos");
            if (res.ok) setPromos(await res.json());
        } catch (error) {
            console.error("Failed to fetch promos:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const parseTargetIds = (raw: string | null): string[] => {
        if (!raw) return [];
        try { return JSON.parse(raw); } catch { return []; }
    };

    const openModal = (promo?: Promo) => {
        if (promo) {
            setEditingPromo(promo);
            setName(promo.name);
            setScope(promo.scope);
            setType(promo.type);
            setValue(promo.value.toString());
            setIsActive(promo.isActive);
            setSelectedTargetIds(parseTargetIds(promo.targetIds));
        } else {
            setEditingPromo(null);
            setName("");
            setScope("GLOBAL");
            setType("PERCENTAGE");
            setValue("");
            setIsActive(true);
            setSelectedTargetIds([]);
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingPromo(null);
    };

    const toggleTargetId = (id: string) => {
        setSelectedTargetIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (scope !== "GLOBAL" && selectedTargetIds.length === 0) {
            showAlert("Please select at least one target for this promo scope.", { type: "warning" });
            return;
        }
        try {
            const payload = {
                name,
                scope,
                type,
                value: Number(value),
                isActive,
                targetIds: scope === "GLOBAL" ? null : selectedTargetIds,
            };

            const method = editingPromo ? "PUT" : "POST";
            const url = editingPromo ? `/api/promos/${editingPromo.id}` : "/api/promos";

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                showAlert(`Promo ${editingPromo ? "updated" : "added"} successfully!`, { type: "success" });
                fetchPromos();
                closeModal();
            } else {
                showAlert("Failed to save promo", { type: "error" });
            }
        } catch (error) {
            console.error("Error saving promo:", error);
            showAlert("Error saving promo", { type: "error" });
        }
    };

    const handleDelete = async (id: string) => {
        const confirmed = await showConfirm("Are you sure you want to delete this promo?");
        if (!confirmed) return;

        try {
            const res = await fetch(`/api/promos/${id}`, { method: "DELETE" });
            if (res.ok) {
                showAlert("Promo deleted!", { type: "success" });
                fetchPromos();
            } else {
                showAlert("Failed to delete promo", { type: "error" });
            }
        } catch (error) {
            showAlert("Error deleting promo", { type: "error" });
        }
    };

    const getTargetLabel = (promo: Promo): string => {
        const ids = parseTargetIds(promo.targetIds);
        if (promo.scope === "GLOBAL" || ids.length === 0) return "All";
        if (promo.scope === "CATEGORY") {
            return ids.map(id => categories.find(c => c.id === id)?.name || "?").join(", ");
        }
        return ids.map(id => products.find(p => p.id === id)?.name || "?").join(", ");
    };

    if (isLoading) return <div className="p-6">Loading promos...</div>;

    const filteredPromos = promos.filter(p =>
        !searchQuery ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.scope.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.type.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="p-6 space-y-4">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold font-open-sauce text-gray-900">Promos & Discounts</h1>
                <button
                    onClick={() => openModal()}
                    className="bg-bbc-primary hover:bg-opacity-90 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors font-medium text-sm"
                >
                    <Plus className="w-4 h-4" />
                    Add Promo
                </button>
            </div>

            <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                    type="text"
                    placeholder="Cari nama, scope, tipe..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/20 focus:border-bbc-primary"
                />
            </div>

            <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                            <th className="px-6 py-4 font-bold">Name</th>
                            <th className="px-6 py-4 font-bold">Scope</th>
                            <th className="px-6 py-4 font-bold">Applies To</th>
                            <th className="px-6 py-4 font-bold text-center">Type</th>
                            <th className="px-6 py-4 font-bold text-right">Value</th>
                            <th className="px-6 py-4 font-bold text-center">Status</th>
                            <th className="px-6 py-4 font-bold text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                        {filteredPromos.length === 0 ? (
                            <tr><td colSpan={7} className="px-6 py-10 text-center text-gray-400 font-medium">Tidak ada promo yang sesuai.</td></tr>
                        ) : filteredPromos.map((promo) => (
                            <tr key={promo.id} className="hover:bg-gray-50 transition-colors group">
                                <td className="px-6 py-4">
                                    <span className="font-bold text-gray-900">{promo.name}</span>
                                </td>
                                <td className="px-6 py-4">
                                    <span className="px-3 py-1 bg-bbc-secondary text-bbc-primary text-xs font-bold rounded-full border border-gray-200">{promo.scope}</span>
                                </td>
                                <td className="px-6 py-4">
                                    <span className="text-sm text-gray-500 max-w-[200px] truncate block font-medium">{getTargetLabel(promo)}</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className="px-3 py-1 bg-bbc-primary/10 text-bbc-primary text-xs font-bold rounded-full border border-bbc-primary/20">{promo.type}</span>
                                </td>
                                <td className="px-6 py-4 font-semibold text-right text-gray-900">
                                    {promo.type === "PERCENTAGE" ? `${promo.value}%` : `Rp ${promo.value.toLocaleString("id-ID")}`}
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className={`text-xs px-3 py-1 rounded-full font-bold border ${promo.isActive ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                                        {promo.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex justify-end gap-2 transition-opacity">
                                        <button
                                            onClick={() => openModal(promo)}
                                            className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors"
                                        >
                                            <Edit className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(promo.id)}
                                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {promos.length === 0 && (
                            <tr>
                                <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                                    <p className="font-medium text-lg">No promos found</p>
                                    <p className="text-sm mt-1">Click &quot;Add Promo&quot; to create one.</p>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-bold mb-4">{editingPromo ? "Edit Promo" : "Add New Promo"}</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Promo Name</label>
                                <input
                                    type="text"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary"
                                    placeholder="e.g. Diskon Opening"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Scope</label>
                                    <select
                                        value={scope}
                                        onChange={(e) => {
                                            setScope(e.target.value as "GLOBAL" | "CATEGORY" | "ITEM");
                                            setSelectedTargetIds([]);
                                        }}
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary"
                                    >
                                        <option value="GLOBAL">Global (All Cart)</option>
                                        <option value="CATEGORY">Category Specific</option>
                                        <option value="ITEM">Item Specific</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                                    <select
                                        value={type}
                                        onChange={(e) => setType(e.target.value as "PERCENTAGE" | "FLAT")}
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary"
                                    >
                                        <option value="PERCENTAGE">Percentage (%)</option>
                                        <option value="FLAT">Flat Nominal (Rp)</option>
                                    </select>
                                </div>
                            </div>

                            {/* Target Picker — visible when scope is CATEGORY or ITEM */}
                            {scope !== "GLOBAL" && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Select {scope === "CATEGORY" ? "Categories" : "Products"} to apply this promo
                                    </label>
                                    <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto p-2 space-y-1 bg-gray-50">
                                        {(scope === "CATEGORY" ? categories : products).map((item) => (
                                            <label
                                                key={item.id}
                                                className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer hover:bg-white transition-colors text-sm ${
                                                    selectedTargetIds.includes(item.id) ? 'bg-bbc-primary/10 border border-bbc-primary/20' : 'border border-transparent'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={selectedTargetIds.includes(item.id)}
                                                    onChange={() => toggleTargetId(item.id)}
                                                    className="rounded text-bbc-primary focus:ring-bbc-primary"
                                                />
                                                <span className="font-medium text-gray-800">{item.name}</span>
                                            </label>
                                        ))}
                                        {(scope === "CATEGORY" ? categories : products).length === 0 && (
                                            <p className="text-xs text-gray-400 text-center py-2">No {scope === "CATEGORY" ? "categories" : "products"} found.</p>
                                        )}
                                    </div>
                                    {selectedTargetIds.length > 0 && (
                                        <p className="text-xs text-bbc-primary mt-1 font-medium">{selectedTargetIds.length} selected</p>
                                    )}
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Discount Value</label>
                                <input
                                    type="number"
                                    required
                                    min="0"
                                    step={type === "PERCENTAGE" ? "0.1" : "1"}
                                    value={value}
                                    onChange={(e) => setValue(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary"
                                    placeholder={type === "PERCENTAGE" ? "e.g. 15" : "e.g. 10000"}
                                />
                            </div>

                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="isActive"
                                    checked={isActive}
                                    onChange={(e) => setIsActive(e.target.checked)}
                                    className="rounded text-bbc-primary focus:ring-bbc-primary"
                                />
                                <label htmlFor="isActive" className="text-sm font-medium text-gray-700">Active</label>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 border border-gray-200 hover:bg-gray-50 rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 text-sm font-medium text-white bg-bbc-primary hover:bg-opacity-90 rounded-lg transition-all"
                                >
                                    {editingPromo ? "Save Changes" : "Create Promo"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
