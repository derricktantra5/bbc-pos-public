"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, Trash2, ReceiptText, Tags , Search, Download } from "lucide-react";
import { format } from "date-fns";
import { useAlert } from "@/components/ui/AlertContext";
import DatePicker from "@/components/ui/DatePicker";

export default function OpexPage() {
    const [expenses, setExpenses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    // OPEX page: P&L expenses only (OPERATIONAL/MARKETING/HR/ASSET). EQUITY withdrawals live in /finance/withdrawals.
    const filteredData = expenses
        .filter((item: any) => item.ledgerGroup !== "EQUITY")
        .filter((item: any) =>
            !searchQuery || Object.values(item).some(val =>
                val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
            )
        );

    const { showConfirm, showAlert } = useAlert();

    const [inventoryItems, setInventoryItems] = useState<any[]>([]);
    const [locations, setLocations] = useState<any[]>([]);

    // Form state
    const [isOpen, setIsOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [form, setForm] = useState({
        ledgerGroup: "OPERATIONAL",
        accountName: "",
        amount: "",
        description: "",
        date: new Date().toISOString().substring(0, 10),
        inventoryItemId: "",
        stockQty: "",
        locationId: "",
    });

    const LEDGER_GROUPS = [
        { id: "OPERATIONAL", label: "Operations (Cafe)" },
        { id: "MARKETING", label: "Marketing / Ads" },
        { id: "HR", label: "HR / Non-Payroll" },
        { id: "ASSET", label: "Asset / Equipment" }
    ];

    const fetchData = async () => {
        setLoading(true);
        try {
            const [expRes, invRes, locRes] = await Promise.all([
                fetch("/api/finance/opex"),
                fetch("/api/inventory"),
                fetch("/api/locations"),
            ]);
            if (expRes.ok) setExpenses(await expRes.json());
            if (invRes.ok) setInventoryItems(await invRes.json());
            if (locRes.ok) {
                const locs = await locRes.json();
                setLocations(locs);
                const cafe = locs.find((l: any) => l.type === "CAFE");
                if (cafe && !form.locationId) setForm(f => ({ ...f, locationId: cafe.id }));
            }
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    useEffect(() => { fetchData(); }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            const res = await fetch("/api/finance/opex", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form)
            });

            if (res.ok) {
                setIsOpen(false);
                setForm({ ledgerGroup: "OPERATIONAL", accountName: "", amount: "", description: "", date: new Date().toISOString().substring(0, 10), inventoryItemId: "", stockQty: "", locationId: form.locationId });
                fetchData();
                showAlert("Expense saved successfully", { type: "success" });
            } else {
                showAlert("Failed to save expense", { type: "error" });
            }
        } catch (error) {
            console.error(error);
            showAlert("Network error", { type: "error" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string, accountName: string) => {
        const confirmed = await showConfirm(`Delete expense for ${accountName}?`, { destructive: true });
        if (!confirmed) return;

        try {
            await fetch(`/api/finance/opex/${id}`, { method: "DELETE" });
            fetchData();
            showAlert("Expense deleted", { type: "success" });
        } catch (error) {
            showAlert("Failed to delete", { type: "error" });
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-red-100 text-red-600 rounded-xl">
                        <ReceiptText className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">OPEX Tracker</h1>
                        <p className="text-gray-600 mt-1">Managing Operational Expenditures & Assets</p>
                    </div>
                </div>
                <button onClick={() => setIsOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-bbc-primary/90 active:scale-95 transition-all">
                    <Plus className="w-5 h-5" /> Add Expense
                </button>
            </div>

            <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden mt-6">
                {loading ? (
                    <div className="p-12 text-center text-gray-500">Loading expenses...</div>
                ) : expenses.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <ReceiptText className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">No expenses recorded yet</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[800px]">
                            <thead>
                                <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <th className="px-6 py-4 font-bold">Date</th>
                                    <th className="px-6 py-4 font-bold">Ledger Group</th>
                                    <th className="px-6 py-4 font-bold">Account / Category</th>
                                    <th className="px-6 py-4 font-bold">Description</th>
                                    <th className="px-6 py-4 font-bold text-right">Amount</th>
                                    <th className="px-6 py-4 text-center font-bold">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {filteredData.map((expense) => (
                                    <tr key={expense.id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                                            {format(new Date(expense.date), "dd MMM yyyy")}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border
                                                ${expense.ledgerGroup === 'OPERATIONAL' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                    expense.ledgerGroup === 'MARKETING' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                        expense.ledgerGroup === 'HR' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                                            'bg-gray-50 text-gray-700 border-gray-200' // ASSET
                                                }`}>
                                                <Tags className="w-3 h-3" />
                                                {expense.ledgerGroup}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 font-bold text-gray-900">
                                            {expense.accountName}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate font-medium" title={expense.description}>
                                            {expense.description || "-"}
                                        </td>
                                        <td className="px-6 py-4 text-right font-bold text-red-600 whitespace-nowrap">
                                            - Rp {expense.amount.toLocaleString("id-ID")}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-center transition-opacity">
                                                <button onClick={() => handleDelete(expense.id, expense.accountName)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors">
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

            {/* Modal */}
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h2 className="text-xl font-bold text-gray-800">New Expense</h2>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                                <DatePicker
                                    value={form.date ? new Date(form.date) : undefined}
                                    onChange={d => setForm({ ...form, date: d ? format(d, 'yyyy-MM-dd') : '' })}
                                    className="w-full block"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Ledger Group</label>
                                <select
                                    required
                                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-bbc-primary focus:outline-none transition-all font-medium text-gray-700"
                                    value={form.ledgerGroup}
                                    onChange={e => setForm({ ...form, ledgerGroup: e.target.value })}
                                >
                                    {LEDGER_GROUPS.map(g => (
                                        <option key={g.id} value={g.id}>{g.label}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Account Category Name</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g., Listrik PLN, FB Ads, Sewa Ruko"
                                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-bbc-primary focus:outline-none transition-all"
                                    value={form.accountName}
                                    onChange={e => setForm({ ...form, accountName: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Amount (Rp)</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -trangray-y-1/2 text-gray-500 font-bold">Rp</span>
                                    <input
                                        type="number"
                                        required
                                        min="0"
                                        placeholder="0"
                                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-bbc-primary focus:outline-none transition-all font-bold text-gray-900"
                                        value={form.amount}
                                        onChange={e => setForm({ ...form, amount: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Description (Optional)</label>
                                <textarea
                                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-bbc-primary focus:outline-none transition-all"
                                    rows={2}
                                    placeholder="Additional notes..."
                                    value={form.description}
                                    onChange={e => setForm({ ...form, description: e.target.value })}
                                />
                            </div>

                            {/* Optional: Link to inventory item → add stock */}
                            <div className="border-t border-gray-100 pt-4">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Tambah Stok? (Opsional)</label>
                                <select
                                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-bbc-primary focus:outline-none transition-all text-sm"
                                    value={form.inventoryItemId}
                                    onChange={e => setForm({ ...form, inventoryItemId: e.target.value })}
                                >
                                    <option value="">— Tidak link ke inventory —</option>
                                    {inventoryItems.map((item: any) => (
                                        <option key={item.id} value={item.id}>{item.name} ({item.purchaseUnit || item.unit})</option>
                                    ))}
                                </select>
                                {form.inventoryItemId && (
                                    <div className="flex gap-2 mt-2">
                                        <div className="flex-1">
                                            <input
                                                type="number"
                                                min="0"
                                                step="1"
                                                placeholder="Qty"
                                                className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-bbc-primary focus:outline-none transition-all font-bold"
                                                value={form.stockQty}
                                                onChange={e => setForm({ ...form, stockQty: e.target.value })}
                                            />
                                        </div>
                                        <select
                                            className="p-2.5 bg-gray-50 border border-gray-300 rounded-lg text-sm"
                                            value={form.locationId}
                                            onChange={e => setForm({ ...form, locationId: e.target.value })}
                                        >
                                            {locations.map((loc: any) => (
                                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setIsOpen(false)} className="flex-1 py-3 px-4 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors">
                                    Cancel
                                </button>
                                <button type="submit" disabled={isSaving} className="flex-1 py-3 px-4 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-opacity-90 disabled:opacity-50 transition-all flex justify-center items-center gap-2">
                                    <ReceiptText className="w-4 h-4" />
                                    {isSaving ? "Saving..." : "Save Expense"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
