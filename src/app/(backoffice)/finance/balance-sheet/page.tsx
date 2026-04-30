"use client";

import React, { useEffect, useState } from "react";
import { Scale, RefreshCw, AlertCircle, Download } from "lucide-react";
import DatePicker from "@/components/ui/DatePicker";
import { format } from "date-fns";

export default function BalanceSheetPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [date, setDate] = useState(new Date().toISOString().substring(0, 10));

    const fetchData = async () => {
        setLoading(true);
        setError("");
        try {
            const res = await fetch(`/api/finance/balance-sheet?date=${date}`);
            if (!res.ok) throw new Error("Failed to fetch balance sheet");
            const json = await res.json();
            setData(json);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [date]);

    const formatRp = (amount: number) => {
        const isNegative = amount < 0;
        const absAmount = Math.abs(amount);
        return `${isNegative ? "-" : ""}Rp ${absAmount.toLocaleString("id-ID")}`;
    };

    const handleExportCSV = () => {
        if (!data) return;
        const csvContent = [
            ["Balance Sheet", `As of ${date}`],
            [],
            ["ASSETS"],
            ["Cash & Bank", data.assets.cash],
            ["Inventory", data.assets.inventory],
            ["Other Assets", data.assets.otherAssets],
            ["Total Assets", data.totalAssets],
            [],
            ["LIABILITIES"],
            ["Tax Payable", data.liabilities.taxPayable],
            ["Other Liabilities", data.liabilities.otherLiabilities],
            ["Total Liabilities", data.liabilities.total],
            [],
            ["EQUITY"],
            ["Owner Equity", data.equity.ownerEquity],
            ["Retained Earnings", data.equity.retainedEarnings],
            ["Total Equity", data.equity.total],
            [],
            ["Total Liabilities & Equity", data.totalLiabilitiesAndEquity],
            ["Status", data.isBalanced ? "BALANCED" : "UNBALANCED"]
        ].map(e => e.join(",")).join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Balance_Sheet_${date}.csv`);
        link.click();
    };

    return (
        <div className="space-y-6 max-w-5xl mx-auto">
            <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-indigo-100 text-indigo-600 rounded-xl">
                        <Scale className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Balance Sheet</h1>
                        <p className="text-gray-600 mt-1">Snapshot of company financial position (Assets = Liabilities + Equity)</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button onClick={handleExportCSV} className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 hover:bg-green-100 rounded-lg transition-colors font-semibold border border-green-200" title="Export CSV">
                        <Download className="w-4 h-4" /> CSV
                    </button>
                    <DatePicker 
                        value={date ? new Date(date) : undefined} 
                        onChange={(d) => setDate(d ? format(d, 'yyyy-MM-dd') : '')} 
                        align="right" 
                    />
                    <button onClick={fetchData} className="p-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors" title="Refresh Data">
                        <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {error && (
                <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 border border-red-200">
                    <AlertCircle className="w-5 h-5" />
                    <p className="font-medium">{error}</p>
                </div>
            )}

            {loading && !data ? (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 flex justify-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-bbc-primary"></div>
                </div>
            ) : data && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden pb-10 print:shadow-none">
                    {/* Company Header */}
                    <div className="px-12 pt-10 pb-6 border-b-2 border-gray-300 text-center space-y-1">
                        <p className="text-xs font-bold uppercase tracking-widest text-gray-500">PT BIG BREW COFFEE INDONESIA</p>
                        <h2 className="text-2xl font-black text-gray-900 uppercase tracking-wide">NERACA (BALANCE SHEET)</h2>
                        <p className="text-sm font-semibold text-gray-600">
                            Per {new Date(date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                        </p>
                        <p className="text-xs text-gray-400 font-medium">(Dalam Rupiah Penuh)</p>
                    </div>

                    <div className="px-12 py-8 max-w-4xl mx-auto font-mono text-sm">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                            {/* ASSETS */}
                            <div>
                                <div className="py-2 border-b-2 border-gray-400 mb-4">
                                    <span className="font-black text-gray-900 uppercase tracking-wider text-xs">ASET</span>
                                </div>
                                <div className="space-y-1">
                                    <p className="font-bold text-gray-700 text-xs uppercase tracking-wide mb-2">Aset Lancar</p>
                                    <div className="flex justify-between items-center py-1.5 pl-4 text-gray-700">
                                        <span>Kas &amp; Bank</span>
                                        <span>{formatRp(data.assets.cash)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-1.5 pl-4 text-gray-700">
                                        <span>Persediaan Bahan Baku</span>
                                        <span>{formatRp(data.assets.inventory)}</span>
                                    </div>

                                    <p className="font-bold text-gray-700 text-xs uppercase tracking-wide mt-4 mb-2">Aset Tidak Lancar</p>
                                    <div className="flex justify-between items-center py-1.5 pl-4 text-gray-700 border-b border-dashed border-gray-200 pb-3">
                                        <span>Aset Tetap (Bersih)</span>
                                        <span>{formatRp(data.assets.otherAssets)}</span>
                                    </div>

                                    <div className="flex justify-between items-center py-3 font-black text-gray-900 bg-blue-50 rounded px-3 mt-2">
                                        <span>JUMLAH ASET</span>
                                        <span className="text-blue-700">{formatRp(data.totalAssets)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* LIABILITIES & EQUITY */}
                            <div>
                                <div className="py-2 border-b-2 border-gray-400 mb-4">
                                    <span className="font-black text-gray-900 uppercase tracking-wider text-xs">LIABILITAS &amp; EKUITAS</span>
                                </div>
                                <div className="space-y-1">
                                    <p className="font-bold text-gray-700 text-xs uppercase tracking-wide mb-2">Liabilitas Jangka Pendek</p>
                                    <div className="flex justify-between items-center py-1.5 pl-4 text-gray-700">
                                        <span>Utang Pajak (PB1)</span>
                                        <span>{formatRp(data.liabilities.taxPayable)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-1.5 pl-4 text-gray-700 border-b border-dashed border-gray-200 pb-3">
                                        <span>Liabilitas Lain-lain</span>
                                        <span>{formatRp(data.liabilities.otherLiabilities)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2 pl-4 font-semibold text-gray-800">
                                        <span>Jumlah Liabilitas</span>
                                        <span className="text-orange-600">{formatRp(data.liabilities.total)}</span>
                                    </div>

                                    <p className="font-bold text-gray-700 text-xs uppercase tracking-wide mt-4 mb-2">Ekuitas Pemilik</p>
                                    <div className="flex justify-between items-center py-1.5 pl-4 text-gray-700">
                                        <span>Modal Disetor</span>
                                        <span>{formatRp(data.equity.ownerEquity)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-1.5 pl-4 text-gray-700 border-b border-dashed border-gray-200 pb-3">
                                        <span>Saldo Laba (Rugi) Ditahan</span>
                                        <span className={data.equity.retainedEarnings < 0 ? "text-red-600" : "text-green-700"}>{formatRp(data.equity.retainedEarnings)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2 pl-4 font-semibold text-gray-800">
                                        <span>Jumlah Ekuitas</span>
                                        <span className="text-purple-700">{formatRp(data.equity.total)}</span>
                                    </div>

                                    <div className="flex justify-between items-center py-3 font-black text-gray-900 bg-purple-50 rounded px-3 mt-2">
                                        <span>JUMLAH LIABILITAS &amp; EKUITAS</span>
                                        <span className="text-purple-700">{formatRp(data.totalLiabilitiesAndEquity)}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Balance check */}
                        <div className={`mt-8 p-4 rounded-xl text-center font-bold text-sm border-2 ${
                            data.isBalanced ? "bg-green-50 border-green-300 text-green-800" : "bg-red-50 border-red-300 text-red-800"
                        }`}>
                            {data.isBalanced
                                ? "✓ Neraca Seimbang (Balanced)"
                                : `⚠ Selisih: ${formatRp(Math.abs(data.totalAssets - data.totalLiabilitiesAndEquity))}`
                            }
                        </div>

                        {/* Signature Block */}
                        <div className="mt-12 pt-8 border-t border-gray-300">
                            <p className="text-xs text-gray-500 text-center mb-10 font-sans">
                                Ditetapkan di Jakarta, {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                            </p>
                            <div className="grid grid-cols-3 gap-4 text-center font-sans text-xs">
                                <div>
                                    <div className="h-16 border-b border-gray-400 mb-2"></div>
                                    <p className="font-bold text-gray-700">Direktur Utama</p>
                                    <p className="text-gray-400 mt-0.5">___________________</p>
                                </div>
                                <div>
                                    <div className="h-16 border-b border-gray-400 mb-2"></div>
                                    <p className="font-bold text-gray-700">Direktur Keuangan</p>
                                    <p className="text-gray-400 mt-0.5">___________________</p>
                                </div>
                                <div>
                                    <div className="h-16 border-b border-gray-400 mb-2"></div>
                                    <p className="font-bold text-gray-700">Akuntan Publik</p>
                                    <p className="text-gray-400 mt-0.5">___________________</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
