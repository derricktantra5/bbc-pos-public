"use client";

import React, { useEffect, useState } from "react";
import { BookMarked, Plus, AlertCircle, Save, X, Trash2, RefreshCw, Search } from "lucide-react";
import DatePicker from "@/components/ui/DatePicker";
import { format } from "date-fns";

export default function JournalPage() {
    const [journals, setJournals] = useState<any[]>([]);
    const [coas, setCoas] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [filterCoa, setFilterCoa] = useState("");
    const [filterFrom, setFilterFrom] = useState("");
    const [filterTo, setFilterTo] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    // Modal State
    const [isOpen, setIsOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    
    const [form, setForm] = useState({
        date: new Date().toISOString().substring(0, 10),
        description: "",
        lines: [
            { coaId: "", debit: 0, credit: 0 },
            { coaId: "", debit: 0, credit: 0 }
        ]
    });

    const fetchJournals = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ page: String(page), pageSize: "50" });
            if (searchQuery) params.set("search", searchQuery);
            if (filterCoa) params.set("coa", filterCoa);
            if (filterFrom) params.set("from", filterFrom);
            if (filterTo) params.set("to", filterTo);
            const jRes = await fetch(`/api/finance/journal?${params.toString()}`);
            if (!jRes.ok) throw new Error("Failed to fetch journals");
            const data = await jRes.json();
            setJournals(data.journals || []);
            setTotal(data.total || 0);
            setTotalPages(data.totalPages || 1);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const fetchCoas = async () => {
        try {
            const cRes = await fetch("/api/finance/coa");
            if (cRes.ok) setCoas(await cRes.json());
        } catch { /* ignore */ }
    };

    const fetchInitialData = async () => { await Promise.all([fetchJournals(), fetchCoas()]); };

    useEffect(() => { fetchCoas(); }, []);
    useEffect(() => { fetchJournals(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [page, filterCoa, filterFrom, filterTo]);
    // Debounced search
    useEffect(() => {
        const t = setTimeout(() => { setPage(1); fetchJournals(); }, 400);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchQuery]);

    const handleAddLine = () => {
        setForm({
            ...form,
            lines: [...form.lines, { coaId: "", debit: 0, credit: 0 }]
        });
    };

    const handleRemoveLine = (index: number) => {
        const newLines = [...form.lines];
        newLines.splice(index, 1);
        setForm({ ...form, lines: newLines });
    };

    const handleLineChange = (index: number, field: string, value: any) => {
        const newLines = [...form.lines];
        newLines[index] = { ...newLines[index], [field]: value };
        // Auto zero credit if debit is entered, and vice versa
        if (field === 'debit' && value > 0) newLines[index].credit = 0;
        if (field === 'credit' && value > 0) newLines[index].debit = 0;
        setForm({ ...form, lines: newLines });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setSuccess("");
        
        // Validate balance
        let totDeb = 0;
        let totCred = 0;
        form.lines.forEach(l => {
            totDeb += Number(l.debit) || 0;
            totCred += Number(l.credit) || 0;
        });

        if (totDeb !== totCred) {
            return setError(`Journal does not balance. Total Debit: ${totDeb}, Total Credit: ${totCred}`);
        }
        if (totDeb === 0) {
            return setError("Amounts must be greater than 0");
        }
        if (form.lines.some(l => !l.coaId)) {
            return setError("All lines must have an account selected.");
        }

        setIsSaving(true);
        try {
            const res = await fetch("/api/finance/journal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    date: form.date,
                    description: form.description,
                    lines: form.lines.map(l => ({
                        coaId: l.coaId,
                        debit: Number(l.debit) || 0,
                        credit: Number(l.credit) || 0
                    }))
                })
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "Failed to save journal");
            }
            
            setIsOpen(false);
            setSuccess("Journal entry recorded successfully.");
            setForm({
                date: new Date().toISOString().substring(0, 10),
                description: "",
                lines: [{ coaId: "", debit: 0, credit: 0 }, { coaId: "", debit: 0, credit: 0 }]
            });
            fetchInitialData();
            setTimeout(() => setSuccess(""), 3000);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsSaving(false);
        }
    };

    const formatRp = (amount: number) => `Rp ${amount.toLocaleString("id-ID")}`;

    const totalDebitCalc = form.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
    const totalCreditCalc = form.lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
    const balanceDiff = Math.abs(totalDebitCalc - totalCreditCalc);

    return (
        <div className="space-y-6 max-w-6xl mx-auto pb-20">
            <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-100 text-purple-600 rounded-xl">
                        <BookMarked className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Manual Journal / Withdrawals</h1>
                        <p className="text-gray-600 mt-1">Record Divides, Capital Injection, or Custom entries directly to Ledger</p>
                    </div>
                </div>

                <button
                    onClick={() => setIsOpen(true)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-bbc-primary text-white font-semibold rounded-xl hover:bg-bbc-primary/90 transition-colors shadow-sm"
                >
                    <Plus className="w-5 h-5" /> Add Entry
                </button>
            </div>

            {error && (
                <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 border border-red-200">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="font-medium">{error}</p>
                </div>
            )}
            
            {success && (
                <div className="p-4 bg-green-50 text-green-700 rounded-xl flex items-center gap-3 border border-green-200">
                    <BookMarked className="w-5 h-5 flex-shrink-0" />
                    <p className="font-medium">{success}</p>
                </div>
            )}

            {/* Modal */}
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="flex justify-between items-center p-6 border-b border-gray-100">
                            <h2 className="text-xl font-bold text-gray-800">New Journal Entry</h2>
                            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-gray-600 p-1">
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        
                        <div className="p-6 overflow-y-auto">
                            <form id="journalForm" onSubmit={handleSubmit} className="space-y-6">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                                        <DatePicker
                                            value={form.date ? new Date(form.date) : undefined}
                                            onChange={d => setForm({ ...form, date: d ? format(d, 'yyyy-MM-dd') : '' })}
                                            className="w-full block"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Description / Narration</label>
                                        <input type="text" required placeholder="e.g. Dividend Payout Q1" className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                                    </div>
                                </div>

                                <div className="mt-6">
                                    <div className="flex justify-between items-end mb-2">
                                        <label className="block text-sm font-medium text-gray-700">Journal Lines (Debits & Credits)</label>
                                    </div>
                                    <div className="bg-gray-50 border border-gray-200 rounded-xl overflow-hidden">
                                        <div className="grid grid-cols-12 gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wider p-3 border-b border-gray-200 bg-gray-100/50">
                                            <div className="col-span-1 text-center">Delete</div>
                                            <div className="col-span-5">Account</div>
                                            <div className="col-span-3 text-right">Debit (Rp)</div>
                                            <div className="col-span-3 text-right">Credit (Rp)</div>
                                        </div>
                                        
                                        {form.lines.map((line, i) => (
                                            <div key={i} className="grid grid-cols-12 gap-2 p-2 border-b border-gray-100 last:border-0 items-center">
                                                <div className="col-span-1 flex justify-center">
                                                    <button type="button" onClick={() => handleRemoveLine(i)} disabled={form.lines.length <= 2} className="p-1.5 text-gray-400 hover:text-red-500 disabled:opacity-30 rounded-lg transition-colors">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                <div className="col-span-5">
                                                    <select required className="w-full p-2 bg-white border border-gray-300 rounded focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary outline-none" value={line.coaId} onChange={e => handleLineChange(i, 'coaId', e.target.value)}>
                                                        <option value="">-- Select Account --</option>
                                                        {coas.map(c => (
                                                            <option key={c.id} value={c.id}>{c.code} - {c.name} ({c.ledgerGroup})</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div className="col-span-3">
                                                    <input type="number" min="0" className="w-full p-2 bg-white border border-gray-300 rounded focus:border-bbc-primary text-right" value={line.debit || ''} onChange={e => handleLineChange(i, 'debit', e.target.value)} placeholder="0" />
                                                </div>
                                                <div className="col-span-3">
                                                    <input type="number" min="0" className="w-full p-2 bg-white border border-gray-300 rounded focus:border-bbc-primary text-right" value={line.credit || ''} onChange={e => handleLineChange(i, 'credit', e.target.value)} placeholder="0" />
                                                </div>
                                            </div>
                                        ))}
                                        
                                        <div className="p-3 border-t border-gray-200 bg-white flex justify-between items-center">
                                            <button type="button" onClick={handleAddLine} className="text-sm font-medium text-bbc-primary hover:text-bbc-primary/80 flex items-center gap-1">
                                                <Plus className="w-4 h-4" /> Add Line
                                            </button>
                                            
                                            <div className="text-sm flex gap-6 items-center">
                                                <div className="flex gap-2">
                                                    <span className="text-gray-500 font-medium whitespace-nowrap">Total Debit:</span>
                                                    <span className="font-bold whitespace-nowrap">{formatRp(totalDebitCalc)}</span>
                                                </div>
                                                <div className="flex gap-2">
                                                    <span className="text-gray-500 font-medium whitespace-nowrap">Total Credit:</span>
                                                    <span className="font-bold whitespace-nowrap">{formatRp(totalCreditCalc)}</span>
                                                </div>
                                                <div className={`font-bold ml-2 px-2 py-0.5 rounded text-xs whitespace-nowrap border ${balanceDiff === 0 ? 'bg-green-100 text-green-700 border-green-200' : 'bg-red-100 text-red-700 border-red-200'}`}>
                                                    {balanceDiff === 0 ? 'BALANCED' : `DIFF: ${formatRp(balanceDiff)}`}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        
                        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3 flex-shrink-0">
                            <button type="button" onClick={() => setIsOpen(false)} className="px-5 py-2.5 text-gray-700 font-semibold bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors">
                                Cancel
                            </button>
                            <button type="submit" form="journalForm" disabled={isSaving || balanceDiff !== 0} className={`px-5 py-2.5 text-white font-semibold rounded-xl flex items-center gap-2 transition-colors ${isSaving || balanceDiff !== 0 ? 'bg-gray-400 cursor-not-allowed' : 'bg-bbc-primary hover:bg-bbc-primary/90'}`}>
                                {isSaving ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                                Record Journal
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mt-6 grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-4 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Cari deskripsi..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/20 focus:border-bbc-primary"
                    />
                </div>
                <div className="md:col-span-3">
                    <select
                        value={filterCoa}
                        onChange={e => { setFilterCoa(e.target.value); setPage(1); }}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/20"
                    >
                        <option value="">Semua Akun</option>
                        {coas.map(c => (
                            <option key={c.id} value={c.code}>{c.code} - {c.name}</option>
                        ))}
                    </select>
                </div>
                <div className="md:col-span-2">
                    <input
                        type="date"
                        value={filterFrom}
                        onChange={e => { setFilterFrom(e.target.value); setPage(1); }}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none"
                    />
                </div>
                <div className="md:col-span-2">
                    <input
                        type="date"
                        value={filterTo}
                        onChange={e => { setFilterTo(e.target.value); setPage(1); }}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none"
                    />
                </div>
                <div className="md:col-span-1 flex items-center justify-center text-xs text-gray-500 font-semibold">
                    {total.toLocaleString("id-ID")} JE
                </div>
            </div>

            {/* List */}
            <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[800px]">
                        <thead>
                            <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <th className="px-6 py-4 font-bold">Date</th>
                                <th className="px-6 py-4 font-bold">Ref / Note</th>
                                <th className="px-6 py-4 font-bold">Accounts</th>
                                <th className="px-6 py-4 font-bold text-right">Debit</th>
                                <th className="px-6 py-4 font-bold text-right">Credit</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm bg-white">
                            {journals.map((j) => (
                                <React.Fragment key={j.id}>
                                    <tr className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4 align-top pt-4 font-bold text-gray-900 whitespace-nowrap" rowSpan={j.lines.length}>
                                            {new Date(j.date).toLocaleDateString("en-GB")}
                                        </td>
                                        <td className="px-6 py-4 align-top pt-4" rowSpan={j.lines.length}>
                                            <p className="font-bold text-gray-700 text-xs bg-gray-100 border border-gray-200 inline-block px-2 py-0.5 rounded mb-1">{j.referenceId}</p>
                                            <p className="text-gray-600 max-w-xs">{j.description}</p>
                                        </td>
                                        <td className="px-6 py-2 pb-0 pt-4">
                                            <span className="font-bold text-gray-900">{j.lines[0]?.coa.name}</span>
                                        </td>
                                        <td className="px-6 py-2 pb-0 pt-4 text-right font-semibold text-gray-800">{j.lines[0]?.debit > 0 ? formatRp(j.lines[0].debit) : ""}</td>
                                        <td className="px-6 py-2 pb-0 pt-4 text-right font-semibold text-gray-800">{j.lines[0]?.credit > 0 ? formatRp(j.lines[0].credit) : ""}</td>
                                    </tr>
                                    {j.lines.slice(1).map((line: any, idx: number) => (
                                        <tr key={line.id} className="hover:bg-gray-50 transition-colors group">
                                            <td className={`px-6 py-2 ${idx === j.lines.length - 2 ? 'pb-4' : ''}`}>
                                                <span className={`${line.credit > 0 ? 'ml-4' : ''} font-bold text-gray-900`}>{line.coa.name}</span>
                                            </td>
                                            <td className={`px-6 py-2 text-right font-semibold text-gray-800 ${idx === j.lines.length - 2 ? 'pb-4' : ''}`}>{line.debit > 0 ? formatRp(line.debit) : ""}</td>
                                            <td className={`px-6 py-2 text-right font-semibold text-gray-800 ${idx === j.lines.length - 2 ? 'pb-4' : ''}`}>{line.credit > 0 ? formatRp(line.credit) : ""}</td>
                                        </tr>
                                    ))}
                                </React.Fragment>
                            ))}
                            {!loading && journals.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                                        <p className="font-medium text-lg">No manual journals recorded.</p>
                                        <p className="text-sm mt-1">Add an entry to see it here.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex justify-between items-center p-4 border-t border-gray-100 bg-gray-50">
                        <button
                            disabled={page <= 1 || loading}
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            className="px-4 py-2 bg-white border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 text-sm font-semibold"
                        >
                            ← Prev
                        </button>
                        <span className="text-sm text-gray-600 font-medium">
                            Halaman {page} dari {totalPages}
                        </span>
                        <button
                            disabled={page >= totalPages || loading}
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            className="px-4 py-2 bg-white border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 text-sm font-semibold"
                        >
                            Next →
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}