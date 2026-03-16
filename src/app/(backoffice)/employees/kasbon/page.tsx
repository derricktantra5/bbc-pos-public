"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, Edit2, Trash2, CheckCircle, HandCoins , Search, Download } from "lucide-react";
import { format } from "date-fns";
import { useAlert } from "@/components/ui/AlertContext";
import DatePicker from "@/components/ui/DatePicker";

export default function KasbonPage() {
    const [cashAdvances, setCashAdvances] = useState<any[]>([]);
    const [employees, setEmployees] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    const filteredData = cashAdvances.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

    const { showConfirm } = useAlert();

    // Form state
    const [isOpen, setIsOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [form, setForm] = useState({
        employeeId: "",
        amount: "",
        description: "",
        date: new Date().toISOString().substring(0, 10)
    });

    const fetchData = async () => {
        setLoading(true);
        try {
            const [caRes, empRes] = await Promise.all([
                fetch("/api/cash-advances").then(r => r.json()),
                fetch("/api/employees").then(r => r.json())
            ]);
            setCashAdvances(caRes);
            setEmployees(empRes);
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    useEffect(() => { fetchData(); }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            const payload = {
                ...form,
                amount: parseFloat(form.amount)
            };

            const res = await fetch("/api/cash-advances", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                setIsOpen(false);
                setForm({ employeeId: "", amount: "", description: "", date: new Date().toISOString().substring(0, 10) });
                fetchData();
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        const confirmed = await showConfirm("Hapus catatan kasbon ini?", { destructive: true });
        if (!confirmed) return;
        await fetch(`/api/cash-advances/${id}`, { method: "DELETE" });
        fetchData();
    };

    const markAsPaid = async (id: string) => {
        const confirmed = await showConfirm("Tandai kasbon ini sudah lunas secara manual? (Biasanya otomatis saat Payroll)", { destructive: false, title: "Lunasi" });
        if (!confirmed) return;
        await fetch(`/api/cash-advances/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "PAID" })
        });
        fetchData();
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-bbc-primary/10 text-bbc-primary rounded-xl">
                        <HandCoins className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Kasbon Karyawan</h1>
                        <p className="text-gray-600 mt-1">Catat & pantau hutang karyawan</p>
                    </div>
                </div>
                <button onClick={() => setIsOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-bbc-primary/90 active:scale-95 transition-all">
                    <Plus className="w-5 h-5" /> Catat Kasbon
                </button>
            </div>

            <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden mt-6">
                {loading ? (
                    <div className="p-12 text-center text-gray-500">Memuat data...</div>
                ) : cashAdvances.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <HandCoins className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">Belum ada kasbon</p>
                    </div>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <th className="px-6 py-4 font-bold">Tanggal</th>
                                <th className="px-6 py-4 font-bold">Karyawan</th>
                                <th className="px-6 py-4 font-bold">Deskripsi</th>
                                <th className="px-6 py-4 font-bold text-right">Nominal</th>
                                <th className="px-6 py-4 font-bold text-center">Status</th>
                                <th className="px-6 py-4 text-center font-bold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {filteredData.map((ca) => (
                                <tr key={ca.id} className="hover:bg-gray-50 transition-colors group">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                                        {format(new Date(ca.date), "dd MMM yyyy")}
                                    </td>
                                    <td className="px-6 py-4 font-bold text-gray-900">
                                        {ca.employee?.name}
                                    </td>
                                    <td className="px-6 py-4 text-sm font-medium text-gray-600">
                                        {ca.description || "-"}
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-red-500 whitespace-nowrap">
                                        Rp {ca.amount.toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold border ${ca.status === 'PAID' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-orange-50 text-orange-700 border-orange-200'
                                            }`}>
                                            {ca.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {ca.status === 'UNPAID' && (
                                                <button onClick={() => markAsPaid(ca.id)} title="Tandai Lunas" className="p-2 text-green-600 hover:bg-gray-100 rounded-lg transition-colors">
                                                    <CheckCircle className="w-5 h-5" />
                                                </button>
                                            )}
                                            <button onClick={() => handleDelete(ca.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors">
                                                <Trash2 className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Modal */}
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h2 className="text-xl font-bold">Catat Kasbon Baru</h2>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Karyawan</label>
                                <select
                                    required
                                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-bbc-primary focus:outline-none"
                                    value={form.employeeId}
                                    onChange={e => setForm({ ...form, employeeId: e.target.value })}
                                >
                                    <option value="">Pilih Karyawan...</option>
                                    {employees.map(emp => (
                                        <option key={emp.id} value={emp.id}>{emp.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Nominal (Rp)</label>
                                <input
                                    type="number"
                                    required
                                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-bbc-primary focus:outline-none"
                                    value={form.amount}
                                    onChange={e => setForm({ ...form, amount: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal</label>
                                <DatePicker
                                    value={form.date ? new Date(form.date) : undefined}
                                    onChange={d => setForm({ ...form, date: d ? format(d, 'yyyy-MM-dd') : '' })}
                                    className="w-full block"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Keterangan (Opsional)</label>
                                <input
                                    type="text"
                                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-bbc-primary focus:outline-none"
                                    value={form.description}
                                    placeholder="Alasan kasbon..."
                                    onChange={e => setForm({ ...form, description: e.target.value })}
                                />
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button type="button" onClick={() => setIsOpen(false)} className="flex-1 py-2 px-4 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-white/60">
                                    Batal
                                </button>
                                <button type="submit" disabled={isSaving} className="flex-1 py-2 px-4 bg-bbc-primary text-white rounded-lg font-bold hover:bg-opacity-90 disabled:opacity-50">
                                    {isSaving ? "Menyimpan..." : "Simpan"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
