"use client";

import { useState, useEffect } from "react";
import { Plus, Search, Banknote, ListFilter } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import DatePicker from "@/components/ui/DatePicker";
import { format } from "date-fns";

export default function CashWithdrawalsPage() {
    const [expenses, setExpenses] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [isExporting, setIsExporting] = useState(false);
    
    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        ledgerGroup: "OPERATIONAL",
        accountName: "",
        amount: "",
        description: ""
    });

    const { showAlert } = useAlert();

    const fetchExpenses = async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/finance/opex");
            if (res.ok) {
                setExpenses(await res.json());
            } else {
                showAlert("Failed to load cash withdrawals", { type: "error" });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchExpenses();
    }, []);

    const filteredExpenses = expenses.filter((exp) => 
        Object.values(exp).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

    const totalOutflow = filteredExpenses.reduce((sum, item) => sum + Number(item.amount), 0);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await fetch("/api/finance/opex", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    date: formData.date,
                    ledgerGroup: formData.ledgerGroup,
                    accountName: formData.accountName,
                    amount: Number(formData.amount),
                    description: formData.description
                })
            });

            if (res.ok) {
                showAlert("Withdrawal recorded successfully", { type: "success" });
                setIsModalOpen(false);
                setFormData({
                    date: new Date().toISOString().split('T')[0],
                    ledgerGroup: "OPERATIONAL",
                    accountName: "",
                    amount: "",
                    description: ""
                });
                fetchExpenses();
            } else {
                const data = await res.json();
                showAlert(data.error || "Failed to save record", { type: "error" });
            }
        } catch (error) {
            console.error(error);
            showAlert("Network error", { type: "error" });
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold font-open-sauce text-gray-900">Cash Withdrawals & OPEX</h1>
                    <p className="text-gray-500 text-sm mt-1">Record manual operational expenses, dividends, and non-barista payroll directly to Ledger</p>
                </div>
                <div className="bg-red-50 border border-red-100 p-4 rounded-xl shadow-sm min-w-[200px] text-right">
                    <p className="text-xs text-red-600 font-semibold uppercase tracking-wider">Total Cash Outflow</p>
                    <p className="text-2xl font-bold text-red-700">Rp {totalOutflow.toLocaleString("id-ID")}</p>
                </div>
            </div>

            <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden flex flex-col mt-6">
                <div className="p-4 border-b border-gray-200 bg-white/50 flex justify-between items-center gap-4 flex-wrap">
                    <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search description, account or category..."
                            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary focus:border-transparent"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="px-4 py-2 bg-bbc-primary text-white rounded-lg hover:bg-bbc-primary/90 flex items-center gap-2 font-medium transition-colors text-sm"
                    >
                        <Plus className="w-4 h-4" />
                        Record Withdrawal
                    </button>
                </div>

                <div className="overflow-x-auto">
                    {isLoading ? (
                        <div className="p-12 text-center text-gray-500">Loading records...</div>
                    ) : filteredExpenses.length === 0 ? (
                        <div className="p-12 text-center text-gray-500">
                            <p>No withdrawals or OPEX records found.</p>
                        </div>
                    ) : (
                        <table className="min-w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <th className="px-6 py-4 font-bold">Date</th>
                                    <th className="px-6 py-4 font-bold">Category Structure</th>
                                    <th className="px-6 py-4 font-bold">Description (Notes)</th>
                                    <th className="px-6 py-4 font-bold text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {filteredExpenses.map((exp: any) => (
                                    <tr key={exp.id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                                            {new Date(exp.date).toLocaleDateString('id-ID')}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-bold text-gray-900">{exp.accountName}</div>
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border mt-1
                                                ${exp.ledgerGroup === 'OPERATIONAL' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                    exp.ledgerGroup === 'MARKETING' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                        exp.ledgerGroup === 'HR' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                                            'bg-gray-50 text-gray-700 border-gray-200' // ASSET & OTHERS
                                                }`}>
                                                {exp.ledgerGroup}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate font-medium">
                                            {exp.description || "-"}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-red-600">
                                            Rp {Number(exp.amount).toLocaleString("id-ID")}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center p-6 border-b border-gray-100">
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <Banknote className="w-5 h-5 text-bbc-primary" />
                                Record Cash Withdrawal
                            </h2>
                        </div>
                        
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                                    <DatePicker
                                        value={formData.date ? new Date(formData.date) : undefined}
                                        onChange={d => setFormData({ ...formData, date: d ? format(d, 'yyyy-MM-dd') : '' })}
                                        className="w-full block"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">Rp</span>
                                        <input
                                            type="number"
                                            required
                                            min="1"
                                            value={formData.amount}
                                            onChange={(e) => setFormData({...formData, amount: e.target.value})}
                                            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Ledger Group</label>
                                    <select
                                        required
                                        value={formData.ledgerGroup}
                                        onChange={(e) => setFormData({...formData, ledgerGroup: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary"
                                    >
                                        <option value="OPERATIONAL">Operational (OPEX)</option>
                                        <option value="MARKETING">Marketing (Ads, KOL)</option>
                                        <option value="HR">HR (Payroll, Allowance)</option>
                                        <option value="ASSET">Asset / Equipment</option>
                                        <option value="EQUITY">Equity (Dividends / Prive)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Specific Account (COA)</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Dividend, Gaji Karyawan"
                                        value={formData.accountName}
                                        onChange={(e) => setFormData({...formData, accountName: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Notes / Description</label>
                                <textarea
                                    rows={3}
                                    value={formData.description}
                                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                                    placeholder="Optional details about this withdrawal..."
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-bbc-primary"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-6 py-2 text-sm font-medium text-white bg-bbc-primary rounded-lg hover:bg-bbc-primary/90"
                                >
                                    Save Record
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}