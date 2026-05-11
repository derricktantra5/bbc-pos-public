"use client";

import { useEffect, useState } from "react";
import { Upload, RefreshCw, Trash2, CheckCircle2, AlertCircle, Banknote } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type StatementEntry = {
    id: string;
    cashCoaCode: string;
    postDate: string;
    description: string;
    creditAmount: number;
    debitAmount: number;
    closeBalance: number;
    matchedJournalLineId: string | null;
};

type LedgerLine = {
    id: string;
    debit: number;
    credit: number;
    journalEntry: { date: string; description: string; referenceId: string | null };
};

type ReconcileData = {
    cashCoa: string;
    statementEntries: StatementEntry[];
    unmatchedLedger: LedgerLine[];
    totals: {
        statementCredit: number;
        statementDebit: number;
        statementNet: number;
        ledgerNet: number;
        diff: number;
        matched: number;
        unmatched: number;
    };
};

const fmtRp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
const fmtDate = (s: string) => new Date(s).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function ReconcileBankPage() {
    const { showAlert, showConfirm } = useAlert();
    const [cashCoa, setCashCoa] = useState("CASH-01");
    const [data, setData] = useState<ReconcileData | null>(null);
    const [loading, setLoading] = useState(false);
    const [csvText, setCsvText] = useState("");
    const [uploading, setUploading] = useState(false);
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");

    const load = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ cashCoa });
            if (from) params.set("from", from);
            if (to) params.set("to", to);
            const res = await fetch(`/api/finance/reconcile-bank?${params}`);
            if (!res.ok) throw new Error("Failed to load");
            setData(await res.json());
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); /* eslint-disable-next-line */ }, [cashCoa]);

    const handleUpload = async (replace: boolean) => {
        if (!csvText.trim()) {
            showAlert("Paste CSV content first", { type: "error" });
            return;
        }
        if (replace) {
            const ok = await showConfirm("Replace mode: hapus SEMUA entries lama untuk " + cashCoa + " sebelum import?", { title: "Konfirmasi" });
            if (!ok) return;
        }
        setUploading(true);
        try {
            const res = await fetch("/api/finance/reconcile-bank", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ cashCoa, csvText, replace }),
            });
            if (!res.ok) {
                const e = await res.json();
                throw new Error(e.error || "Upload failed");
            }
            const result = await res.json();
            showAlert(`Imported ${result.imported}, auto-matched ${result.autoMatched}, skipped ${result.skipped}`, { type: "success" });
            setCsvText("");
            load();
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setUploading(false);
        }
    };

    const handleClear = async () => {
        const ok = await showConfirm(`Hapus SEMUA statement entries untuk ${cashCoa}?`, { title: "Konfirmasi" });
        if (!ok) return;
        const res = await fetch(`/api/finance/reconcile-bank/clear?cashCoa=${cashCoa}`, { method: "DELETE" });
        if (res.ok) { showAlert("Cleared", { type: "success" }); load(); }
    };

    const handleManualMatch = async (entryId: string, journalLineId: string) => {
        const res = await fetch("/api/finance/reconcile-bank/match", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ entryId, journalLineId }),
        });
        if (res.ok) { showAlert("Matched", { type: "success" }); load(); }
    };

    const handleUnmatch = async (entryId: string) => {
        const res = await fetch("/api/finance/reconcile-bank/match", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ entryId, unmatch: true }),
        });
        if (res.ok) { showAlert("Unmatched", { type: "success" }); load(); }
    };

    const handleFile = async (file: File) => {
        const text = await file.text();
        setCsvText(text);
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4 mb-4">
                    <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
                        <Banknote className="w-7 h-7" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Bank Reconciliation</h1>
                        <p className="text-gray-500 text-sm">Match bank statement entries dgn journal ledger per cash account.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Cash Account</label>
                        <select
                            value={cashCoa}
                            onChange={e => setCashCoa(e.target.value)}
                            className="w-full border rounded-lg p-2 text-sm"
                        >
                            <option value="CASH-01">CASH-01 — BCA</option>
                            <option value="CASH-02">CASH-02 — Mandiri</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">From</label>
                        <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-full border rounded-lg p-2 text-sm" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">To</label>
                        <input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-full border rounded-lg p-2 text-sm" />
                    </div>
                    <div className="flex items-end gap-2">
                        <button onClick={load} className="bg-bbc-primary text-white rounded-lg px-4 py-2 text-sm font-bold flex items-center gap-2">
                            <RefreshCw className="w-4 h-4" /> Refresh
                        </button>
                        <button onClick={handleClear} className="bg-red-50 text-red-600 border border-red-200 rounded-lg px-3 py-2 text-sm font-bold">
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Upload */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="font-bold mb-3 flex items-center gap-2"><Upload className="w-5 h-5" /> Upload CSV Statement</h3>
                <div className="mb-3">
                    <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
                        className="text-sm"
                    />
                </div>
                <textarea
                    value={csvText}
                    onChange={e => setCsvText(e.target.value)}
                    rows={6}
                    placeholder="Atau paste isi CSV di sini... (format Mandiri: AccountNo;Ccy;PostDate;Remarks;AdditionalDesc;Credit;Debit;CloseBalance)"
                    className="w-full border rounded-lg p-2 text-xs font-mono"
                />
                <div className="flex gap-2 mt-3">
                    <button onClick={() => handleUpload(false)} disabled={uploading || !csvText.trim()} className="bg-bbc-primary text-white rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50">
                        {uploading ? "Uploading..." : "Append + Auto-match"}
                    </button>
                    <button onClick={() => handleUpload(true)} disabled={uploading || !csvText.trim()} className="bg-amber-600 text-white rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50">
                        Replace All + Auto-match
                    </button>
                </div>
            </div>

            {/* Summary */}
            {data && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                        <p className="text-xs uppercase font-bold text-emerald-700">Matched</p>
                        <p className="text-2xl font-black text-emerald-800">{data.totals.matched}</p>
                    </div>
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                        <p className="text-xs uppercase font-bold text-red-700">Unmatched</p>
                        <p className="text-2xl font-black text-red-800">{data.totals.unmatched}</p>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                        <p className="text-xs uppercase font-bold text-blue-700">Statement Net</p>
                        <p className="text-lg font-mono font-bold text-blue-800">{fmtRp(data.totals.statementNet)}</p>
                    </div>
                    <div className={`border rounded-xl p-4 ${Math.abs(data.totals.diff) < 1 ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}>
                        <p className="text-xs uppercase font-bold text-gray-700">Diff (Ledger - Stmt)</p>
                        <p className="text-lg font-mono font-bold text-gray-800">{fmtRp(data.totals.diff)}</p>
                    </div>
                </div>
            )}

            {/* Statement entries */}
            {data && data.statementEntries.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="px-5 py-3 border-b font-bold">Statement Entries ({data.statementEntries.length})</div>
                    <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                        <table className="w-full text-xs">
                            <thead className="bg-gray-50 sticky top-0">
                                <tr>
                                    <th className="text-left p-2">Date</th>
                                    <th className="text-left p-2">Description</th>
                                    <th className="text-right p-2 text-emerald-700">Credit (in)</th>
                                    <th className="text-right p-2 text-red-700">Debit (out)</th>
                                    <th className="text-right p-2">Balance</th>
                                    <th className="text-center p-2">Match</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {data.statementEntries.map(e => (
                                    <tr key={e.id} className={e.matchedJournalLineId ? "bg-emerald-50/40" : "hover:bg-gray-50"}>
                                        <td className="p-2 font-mono whitespace-nowrap">{fmtDate(e.postDate)}</td>
                                        <td className="p-2 max-w-md truncate" title={e.description}>{e.description}</td>
                                        <td className="p-2 text-right font-mono text-emerald-700">{e.creditAmount > 0 ? fmtRp(e.creditAmount) : "—"}</td>
                                        <td className="p-2 text-right font-mono text-red-700">{e.debitAmount > 0 ? fmtRp(e.debitAmount) : "—"}</td>
                                        <td className="p-2 text-right font-mono text-gray-600">{fmtRp(e.closeBalance)}</td>
                                        <td className="p-2 text-center">
                                            {e.matchedJournalLineId ? (
                                                <button onClick={() => handleUnmatch(e.id)} className="text-emerald-600 hover:text-amber-600" title="Unmatch">
                                                    <CheckCircle2 className="w-4 h-4 inline" />
                                                </button>
                                            ) : (
                                                <span className="text-amber-600" title="Unmatched">
                                                    <AlertCircle className="w-4 h-4 inline" />
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Unmatched ledger */}
            {data && data.unmatchedLedger.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border border-amber-200 overflow-hidden">
                    <div className="px-5 py-3 border-b font-bold text-amber-700">Unmatched Ledger Lines ({data.unmatchedLedger.length}) — di journal tapi belum match ke statement</div>
                    <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                        <table className="w-full text-xs">
                            <thead className="bg-gray-50 sticky top-0">
                                <tr>
                                    <th className="text-left p-2">JE Date</th>
                                    <th className="text-left p-2">Description</th>
                                    <th className="text-right p-2 text-emerald-700">Debit (in cash)</th>
                                    <th className="text-right p-2 text-red-700">Credit (out cash)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {data.unmatchedLedger.map(l => (
                                    <tr key={l.id} className="hover:bg-gray-50">
                                        <td className="p-2 font-mono whitespace-nowrap">{fmtDate(l.journalEntry.date)}</td>
                                        <td className="p-2 max-w-md truncate" title={l.journalEntry.description}>{l.journalEntry.description}</td>
                                        <td className="p-2 text-right font-mono text-emerald-700">{l.debit > 0 ? fmtRp(l.debit) : "—"}</td>
                                        <td className="p-2 text-right font-mono text-red-700">{l.credit > 0 ? fmtRp(l.credit) : "—"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {loading && <div className="text-center text-gray-400 p-8">Loading...</div>}
        </div>
    );
}
