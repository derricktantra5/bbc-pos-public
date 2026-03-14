"use client";

import { useState, useEffect } from "react";
import { Plus, Edit, Trash2 } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type Promo = {
    id: string;
    name: string;
    scope: "GLOBAL" | "CATEGORY" | "ITEM";
    type: "PERCENTAGE" | "FLAT";
    value: number;
    isActive: boolean;
};

export default function PromosPage() {
    const [promos, setPromos] = useState<Promo[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPromo, setEditingPromo] = useState<Promo | null>(null);

    // Form states
    const [name, setName] = useState("");
    const [scope, setScope] = useState<"GLOBAL" | "CATEGORY" | "ITEM">("GLOBAL");
    const [type, setType] = useState<"PERCENTAGE" | "FLAT">("PERCENTAGE");
    const [value, setValue] = useState("");
    const [isActive, setIsActive] = useState(true);

    const { showAlert, showConfirm } = useAlert();

    useEffect(() => {
        fetchPromos();
    }, []);

    const fetchPromos = async () => {
        try {
            const res = await fetch("/api/promos");
            if (res.ok) {
                const data = await res.json();
                setPromos(data);
            }
        } catch (error) {
            console.error("Failed to fetch promos:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const openModal = (promo?: Promo) => {
        if (promo) {
            setEditingPromo(promo);
            setName(promo.name);
            setScope(promo.scope);
            setType(promo.type);
            setValue(promo.value.toString());
            setIsActive(promo.isActive);
        } else {
            setEditingPromo(null);
            setName("");
            setScope("GLOBAL");
            setType("PERCENTAGE");
            setValue("");
            setIsActive(true);
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingPromo(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const payload = {
                name,
                scope,
                type,
                value: Number(value),
                isActive,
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

    if (isLoading) return <div className="p-6">Loading promos...</div>;

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold font-open-sauce text-gray-900">Promos & Discounts</h1>
                <button
                    onClick={() => openModal()}
                    className="bg-bbc-primary hover:bg-opacity-90 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors font-medium text-sm"
                >
                    <Plus className="w-4 h-4" />
                    Add Promo
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-gray-50 border-b border-gray-100 text-gray-600 text-sm">
                            <th className="p-4 font-semibold">Name</th>
                            <th className="p-4 font-semibold">Scope</th>
                            <th className="p-4 font-semibold">Type</th>
                            <th className="p-4 font-semibold">Value</th>
                            <th className="p-4 font-semibold">Status</th>
                            <th className="p-4 font-semibold text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {promos.map((promo) => (
                            <tr key={promo.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                                <td className="p-4">
                                    <span className="font-semibold text-gray-900">{promo.name}</span>
                                </td>
                                <td className="p-4">
                                    <span className="text-sm bg-gray-100 px-2 py-1 rounded text-gray-600">{promo.scope}</span>
                                </td>
                                <td className="p-4">
                                    <span className="text-sm bg-blue-50 text-blue-600 px-2 py-1 rounded">{promo.type}</span>
                                </td>
                                <td className="p-4 font-medium text-gray-800">
                                    {promo.type === "PERCENTAGE" ? `${promo.value}%` : `Rp ${promo.value.toLocaleString("id-ID")}`}
                                </td>
                                <td className="p-4">
                                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${promo.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {promo.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                </td>
                                <td className="p-4 text-right">
                                    <div className="flex justify-end gap-2">
                                        <button
                                            onClick={() => openModal(promo)}
                                            className="p-1.5 text-gray-400 hover:text-bbc-primary hover:bg-blue-50 rounded transition-colors"
                                        >
                                            <Edit className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(promo.id)}
                                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {promos.length === 0 && (
                            <tr>
                                <td colSpan={6} className="p-8 text-center text-gray-500">
                                    No promos found. Click &quot;Add Promo&quot; to create one.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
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
                                        onChange={(e) => setScope(e.target.value as "GLOBAL" | "CATEGORY" | "ITEM")}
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
