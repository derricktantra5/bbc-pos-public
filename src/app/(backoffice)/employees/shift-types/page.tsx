"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, ToggleLeft, ToggleRight, Clock } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type ShiftType = {
    id: string;
    name: string;
    isActive: boolean;
    createdAt: string;
};

export default function ShiftTypesPage() {
    const { showAlert, showConfirm } = useAlert();
    const [shiftTypes, setShiftTypes] = useState<ShiftType[]>([]);
    const [loading, setLoading] = useState(true);
    const [newName, setNewName] = useState("");
    const [adding, setAdding] = useState(false);

    const fetchShiftTypes = async () => {
        try {
            const res = await fetch("/api/shift-types");
            if (res.ok) setShiftTypes(await res.json());
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchShiftTypes(); }, []);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) return;
        setAdding(true);
        try {
            const res = await fetch("/api/shift-types", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: newName.trim() }),
            });
            if (!res.ok) throw new Error("Failed to add");
            setNewName("");
            await fetchShiftTypes();
            showAlert("Shift type added!", { type: "success" });
        } catch {
            showAlert("Failed to add shift type", { type: "error" });
        } finally {
            setAdding(false);
        }
    };

    const handleToggle = async (st: ShiftType) => {
        try {
            const res = await fetch(`/api/shift-types/${st.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isActive: !st.isActive }),
            });
            if (!res.ok) throw new Error("Failed to update");
            await fetchShiftTypes();
        } catch {
            showAlert("Failed to update shift type", { type: "error" });
        }
    };

    const handleDelete = async (st: ShiftType) => {
        const confirmed = await showConfirm(`Hapus shift type "${st.name}"?`, { title: "Konfirmasi Hapus" });
        if (!confirmed) return;
        try {
            const res = await fetch(`/api/shift-types/${st.id}`, { method: "DELETE" });
            if (!res.ok) throw new Error("Failed to delete");
            await fetchShiftTypes();
            showAlert("Shift type deleted.", { type: "success" });
        } catch {
            showAlert("Failed to delete", { type: "error" });
        }
    };

    return (
        <div className="space-y-6 max-w-xl">
            <div>
                <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary flex items-center gap-2">
                    <Clock className="w-8 h-8" /> Shift Types
                </h1>
                <p className="text-gray-600 mt-1">Kelola tipe shift yang tersedia saat absensi barista</p>
            </div>

            {/* Add form */}
            <form onSubmit={handleAdd} className="flex gap-2">
                <input
                    type="text"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    placeholder="Nama shift baru (e.g. Pagi)"
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                />
                <button
                    type="submit"
                    disabled={adding || !newName.trim()}
                    className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition-all disabled:opacity-50"
                >
                    <Plus className="w-4 h-4" /> Tambah
                </button>
            </form>

            {/* List */}
            <div className="bg-white rounded-xl shadow-md border border-gray-300 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-gray-400">Loading...</div>
                ) : shiftTypes.length === 0 ? (
                    <div className="p-8 text-center text-gray-400">Belum ada shift type. Tambahkan di atas.</div>
                ) : (
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="text-left px-4 py-3 font-semibold text-gray-700">Nama Shift</th>
                                <th className="text-center px-4 py-3 font-semibold text-gray-700">Status</th>
                                <th className="px-4 py-3" />
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {shiftTypes.map(st => (
                                <tr key={st.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-4 py-3 font-medium text-gray-900">{st.name}</td>
                                    <td className="px-4 py-3 text-center">
                                        <button onClick={() => handleToggle(st)} className="inline-flex items-center gap-1.5 text-xs font-bold">
                                            {st.isActive ? (
                                                <><ToggleRight className="w-5 h-5 text-green-500" /><span className="text-green-600">Aktif</span></>
                                            ) : (
                                                <><ToggleLeft className="w-5 h-5 text-gray-400" /><span className="text-gray-400">Nonaktif</span></>
                                            )}
                                        </button>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <button onClick={() => handleDelete(st)} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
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
