"use client";

import React, { useEffect, useState } from "react";
import DateRangePicker, { DateRange } from "@/components/ui/DateRangePicker";

import { format, startOfMonth, endOfMonth } from "date-fns";
import { TrendingUp, RefreshCw, AlertCircle, Download } from "lucide-react";

export default function IncomeStatementPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [dateRange, setDateRange] = useState<DateRange>({
        from: startOfMonth(new Date()),
        to: endOfMonth(new Date())
    }); // YYYY-MM

    const fetchData = async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams();
            if (dateRange.from) params.set("from", dateRange.from.toISOString());
            if (dateRange.to) params.set("to", dateRange.to.toISOString());
            const res = await fetch(`/api/finance/income-statement?${params.toString()}`);
            if (!res.ok) throw new Error("Failed to fetch income statement");
            const json = await res.json();
            setData(json);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (dateRange.from && dateRange.to) {
            fetchData();
        }
    }, [dateRange]);

    const formatRp = (amount: number | undefined) => {
        if (amount === undefined) return "Rp 0";
        return `Rp ${amount.toLocaleString("id-ID")}`;
    };

    const handleExportCSV = () => {
        if (!data) return;
        const csvContent = [
            ["Income Statement", `Period: ${data.period.start} to ${data.period.end}`],
            [],
            ["REVENUE"],
            ["Gross Revenue", data.revenue.gross],
            ["Sales Discounts", data.revenue.discounts || 0],
            ["Net Sales", data.revenue.net || data.revenue.gross],
            [],
            ["COST OF GOODS SOLD (COGS)", data.revenue.cogs],
            [],
            ["GROSS PROFIT", data.revenue.grossProfit],
            [],
            ["OPERATING EXPENSES (OPEX)"],
            ["Operational", data.opex.operational],
            ["Marketing", data.opex.marketing],
            ["Human Resources", data.opex.hr.total],
            ["Total Opex", data.opex.total],
            [],
            ["NET PROFIT", data.netProfit]
        ].map(e => e.join(",")).join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Income_Statement_${format(dateRange.from || new Date(), "yyyy-MM")}.csv`);
        link.click();
    };

    return (
        <div className="space-y-6 max-w-5xl mx-auto">
            <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-green-100 text-green-600 rounded-xl">
                        <TrendingUp className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Income Statement</h1>
                        <p className="text-gray-600 mt-1">Laporan Laba / Rugi</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button onClick={handleExportCSV} className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 hover:bg-green-100 rounded-lg transition-colors font-semibold border border-green-200" title="Export CSV">
                        <Download className="w-4 h-4" /> CSV
                    </button>
                    <DateRangePicker value={dateRange} onChange={setDateRange} align="right" />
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
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="space-y-6">
                        <h2 className="text-center font-black text-2xl text-gray-900 mb-1">BBC POS</h2>
                        <h3 className="text-center font-bold text-gray-500 mb-8 pb-8 border-b border-gray-200">
                            Income Statement<br />
                            <span className="text-sm font-medium">For the Month Ending {new Date(data.period.end).toLocaleDateString("id-ID", { month: 'long', year: 'numeric' })}</span>
                        </h3>

                        <div className="max-w-3xl mx-auto font-mono text-sm md:text-base space-y-2">
                            {/* REVENUE */}
                            <div className="flex justify-between items-center py-2 font-bold text-gray-900 uppercase">
                                <span>I. Revenue</span>
                                <span>{formatRp(data.revenue.gross)}</span>
                            </div>

                            {/* COGS */}
                            <div className="flex justify-between items-center py-2 border-b border-gray-300 pb-4">
                                <span className="pl-6 text-gray-600">Less: Cost of Goods Sold (COGS)</span>
                                <span className="text-red-600">({formatRp(data.revenue.cogs)})</span>
                            </div>

                            {/* GROSS PROFIT */}
                            <div className="flex justify-between items-center py-4 bg-gray-50/50 px-4 rounded-lg font-bold text-lg text-gray-900 mt-2">
                                <span>GROSS PROFIT</span>
                                <span>{formatRp(data.revenue.grossProfit)}</span>
                            </div>

                            <div className="py-6"></div>

                            {/* OPEX */}
                            <div className="py-2 font-bold text-gray-900 uppercase">
                                <span>II. Operating Expenses (OPEX)</span>
                            </div>

                            <div className="flex justify-between items-center py-2 text-gray-600 group hover:bg-white/60 px-2 rounded -mx-2">
                                <span className="pl-6">Operational Expense (Utilities, Rent, etc)</span>
                                <span>{formatRp(data.opex.operational)}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 text-gray-600 group hover:bg-white/60 px-2 rounded -mx-2">
                                <span className="pl-6">Marketing & Advertising</span>
                                <span>{formatRp(data.opex.marketing)}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 text-gray-600 group hover:bg-white/60 px-2 rounded -mx-2">
                                <span className="pl-6">HR Expense (Manual Record)</span>
                                <span>{formatRp(data.opex.hr.manual)}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 text-gray-600 group hover:bg-white/60 px-2 rounded -mx-2">
                                <span className="pl-6">Wages / Salaried Payroll</span>
                                <span>{formatRp(data.opex.hr.payroll)}</span>
                            </div>

                            {/* TOTAL OPEX */}
                            <div className="flex justify-between items-center py-2 border-t border-gray-300 pt-4 mt-2">
                                <span className="pl-6 font-bold text-gray-700">Total Operating Expenses</span>
                                <span className="text-red-600 font-bold">({formatRp(data.opex.total)})</span>
                            </div>

                            <div className="py-6"></div>

                            {/* NET PROFIT */}
                            <div className={`flex justify-between items-center py-6 px-6 rounded-xl border-2 font-black text-2xl ${data.netProfit >= 0
                                ? 'bg-green-50 border-green-200 text-green-700'
                                : 'bg-red-50 border-red-200 text-red-700'
                                }`}>
                                <span>NET PROFIT (LOSS)</span>
                                <span>
                                    {data.netProfit < 0 ? `(${formatRp(Math.abs(data.netProfit))})` : formatRp(data.netProfit)}
                                </span>
                            </div>

                            {/* Additional Info Section */}
                            <div className="mt-12 pt-8 border-t border-dashed border-gray-300">
                                <p className="text-xs text-gray-400 font-sans uppercase font-bold tracking-wider mb-2">Non P&L Notes / Balance Sheet Items</p>
                                <div className="bg-gray-50 p-4 rounded-lg text-xs space-y-2 text-gray-600 font-sans">
                                    <div className="flex justify-between">
                                        <span>Capital Expenditures (Asset Purchases)</span>
                                        <span className="font-mono">{formatRp(data.assetExpenditure)}</span>
                                    </div>
                                    <p className="italic text-gray-500 mt-2">*Asset purchases are capitalized on the balance sheet and are not deducted from the current period&apos;s Income Statement.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
