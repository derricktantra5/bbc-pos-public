"use client";

import React, { useEffect, useState } from "react";
import { Scale, RefreshCw, AlertCircle, Download } from "lucide-react";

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
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-bbc-primary focus:outline-none font-medium text-gray-700 bg-gray-50 hover:bg-white transition-colors"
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-20">
                    {/* ASSETS */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                        <div className="p-5 border-b border-gray-200 bg-blue-50/50">
                            <h2 className="text-xl font-bold text-blue-900 border-b-2 border-blue-200 inline-block pb-1">Assets</h2>
                        </div>
                        <div className="p-6 space-y-4 flex-1">
                            <div className="flex justify-between text-gray-700 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                                <span className="font-medium">Cash & Bank</span>
                                <span className="font-semibold">{formatRp(data.assets.cash)}</span>
                            </div>
                            <div className="flex justify-between text-gray-700 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                                <span className="font-medium">Inventory Value</span>
                                <span className="font-semibold">{formatRp(data.assets.inventory)}</span>
                            </div>
                            <div className="flex justify-between text-gray-700 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                                <span className="font-medium">Other Fixed Assets</span>
                                <span className="font-semibold">{formatRp(data.assets.otherAssets)}</span>
                            </div>
                        </div>
                        <div className="p-6 bg-blue-50 border-t border-blue-100">
                            <div className="flex justify-between items-center">
                                <span className="text-lg font-bold text-blue-900">Total Assets</span>
                                <span className="text-2xl font-black text-blue-700">{formatRp(data.totalAssets)}</span>
                            </div>
                        </div>
                    </div>

                    {/* LIABILITIES & EQUITY */}
                    <div className="flex flex-col gap-6">
                        {/* LIABILITIES */}
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="p-5 border-b border-gray-200 bg-orange-50/50">
                                <h2 className="text-xl font-bold text-orange-900 border-b-2 border-orange-200 inline-block pb-1">Liabilities</h2>
                            </div>
                            <div className="p-6 space-y-4">
                                <div className="flex justify-between text-gray-700 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                                    <span className="font-medium">Tax Payable (PB1)</span>
                                    <span className="font-semibold">{formatRp(data.liabilities.taxPayable)}</span>
                                </div>
                                <div className="flex justify-between text-gray-700 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                                    <span className="font-medium">Other Liabilities</span>
                                    <span className="font-semibold">{formatRp(data.liabilities.otherLiabilities)}</span>
                                </div>
                                <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                                    <span className="font-bold text-gray-800">Total Liabilities</span>
                                    <span className="text-lg font-bold text-orange-700">{formatRp(data.liabilities.total)}</span>
                                </div>
                            </div>
                        </div>

                        {/* EQUITY */}
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="p-5 border-b border-gray-200 bg-purple-50/50">
                                <h2 className="text-xl font-bold text-purple-900 border-b-2 border-purple-200 inline-block pb-1">Equity</h2>
                            </div>
                            <div className="p-6 space-y-4">
                                <div className="flex justify-between text-gray-700 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                                    <span className="font-medium">Owner Equity (Modal)</span>
                                    <span className="font-semibold">{formatRp(data.equity.ownerEquity)}</span>
                                </div>
                                <div className="flex justify-between text-gray-700 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                                    <span className="font-medium">Retained Earnings (Net Income)</span>
                                    <span className={`font-semibold ${data.equity.retainedEarnings < 0 ? 'text-red-500' : 'text-green-600'}`}>
                                        {formatRp(data.equity.retainedEarnings)}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                                    <span className="font-bold text-gray-800">Total Equity</span>
                                    <span className="text-lg font-bold text-purple-700">{formatRp(data.equity.total)}</span>
                                </div>
                            </div>
                        </div>

                        {/* TOTAL L&E */}
                        <div className={`p-6 rounded-2xl shadow-sm border ${data.isBalanced ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                            <div className="flex justify-between items-center">
                                <div>
                                    <span className={`text-lg font-bold ${data.isBalanced ? 'text-green-900' : 'text-red-900'}`}>Total Liabilities & Equity</span>
                                    {!data.isBalanced && <p className="text-xs text-red-600 mt-1 font-semibold">Ledger is unbalanced! Diff: {formatRp(data.totalAssets - data.totalLiabilitiesAndEquity)}</p>}
                                </div>
                                <span className={`text-2xl font-black ${data.isBalanced ? 'text-green-700' : 'text-red-700'}`}>{formatRp(data.totalLiabilitiesAndEquity)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
