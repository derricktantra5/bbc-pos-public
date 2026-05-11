"use client";

import React, { useEffect, useState } from "react";
import DateRangePicker, { DateRange } from "@/components/ui/DateRangePicker";

import { format, startOfMonth, endOfMonth } from "date-fns";
import { TrendingDown, RefreshCw, AlertCircle, ArrowDownRight, ArrowUpRight, Download } from "lucide-react";

export default function CashflowPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [dateRange, setDateRange] = useState<DateRange>({
        from: startOfMonth(new Date()),
        to: endOfMonth(new Date())
    });

    const fetchData = async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams();
            if (dateRange.from) {
                const d = dateRange.from;
                params.set("from", `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
            }
            if (dateRange.to) {
                const d = dateRange.to;
                params.set("to", `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
            }
            const res = await fetch(`/api/finance/cashflow?${params.toString()}`);
            if (!res.ok) throw new Error("Failed to fetch cashflow statement");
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
            ["Cashflow Statement", `Period: ${data.period.start} to ${data.period.end}`],
            [],
            ["CASH INFLOWS (RECEIPTS)"],
            ["Gross Sales (Revenue)", data.inflows.sales],
            ["Total Inflows", data.inflows.total],
            [],
            ["CASH OUTFLOWS (PAYMENTS)"],
            ["Supplier Payments (PO)", data.outflows.purchaseOrders],
            ["Operating Expenses", data.outflows.opex],
            ["Payroll Payments", data.outflows.payroll],
            ["Asset Expenditures", data.outflows.assets],
            ["Total Outflows", data.outflows.total],
            [],
            ["NET CASHFLOW (Inflows - Outflows)", data.netCashflow]
        ].map(e => e.join(",")).join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Cashflow_${format(dateRange.from || new Date(), "yyyy-MM")}.csv`);
        link.click();
    };

    return (
        <div className="space-y-6 max-w-5xl mx-auto">
            <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-100 text-bbc-primary rounded-xl">
                        <TrendingDown className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Statement of Cash Flow</h1>
                        <p className="text-gray-600 mt-1">Arus Kas Masuk & Keluar</p>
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
                            Statement of Cash Flows<br />
                            <span className="text-sm font-medium">For the Month Ending {new Date(data.period.end).toLocaleDateString("id-ID", { month: 'long', year: 'numeric' })}</span>
                        </h3>

                        <div className="max-w-3xl mx-auto font-mono text-sm md:text-base space-y-2">
                            {/* INFLOWS */}
                            <div className="py-2 flex items-center gap-2 font-bold text-green-700 uppercase bg-green-50 p-3 rounded-lg border border-green-100 mb-4">
                                <ArrowUpRight className="w-5 h-5" />
                                <span>I. Cash Inflows</span>
                            </div>

                            <div className="flex justify-between items-center py-2 text-gray-700 font-medium px-2 rounded -mx-2">
                                <span className="pl-6">Cash Receipts from Customers (Sales)</span>
                                <span>{formatRp(data.inflows.sales)}</span>
                            </div>

                            {data.inflows.openingBalance > 0 && (
                                <div className="flex justify-between items-center py-2 text-gray-700 font-medium px-2 rounded -mx-2">
                                    <span className="pl-6">Opening Balance / Capital Injection</span>
                                    <span>{formatRp(data.inflows.openingBalance)}</span>
                                </div>
                            )}

                            {data.inflows.other > 0 && (
                                <div className="flex justify-between items-center py-2 text-gray-700 font-medium px-2 rounded -mx-2">
                                    <span className="pl-6">Other Inflows</span>
                                    <span>{formatRp(data.inflows.other)}</span>
                                </div>
                            )}

                            <div className="flex justify-between items-center py-4 border-b-2 border-gray-300 font-bold text-gray-900">
                                <span className="pl-6">Total Cash Inflows</span>
                                <span>{formatRp(data.inflows.total)}</span>
                            </div>

                            <div className="py-4"></div>

                            {/* OUTFLOWS */}
                            <div className="py-2 flex items-center gap-2 font-bold text-red-700 uppercase bg-red-50 p-3 rounded-lg border border-red-100 mb-4">
                                <ArrowDownRight className="w-5 h-5" />
                                <span>II. Cash Outflows</span>
                            </div>

                            <div className="flex justify-between items-center py-2 text-gray-700 font-medium px-2 rounded -mx-2">
                                <span className="pl-6">Cash Paid to Suppliers (Purchase Orders)</span>
                                <span>{formatRp(data.outflows.purchaseOrders)}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 text-gray-700 font-medium px-2 rounded -mx-2">
                                <span className="pl-6">Cash Paid for Operating Expenses</span>
                                <span>{formatRp(data.outflows.opex)}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 text-gray-700 font-medium px-2 rounded -mx-2">
                                <span className="pl-6">Cash Paid for Assets / Equipment</span>
                                <span>{formatRp(data.outflows.assets)}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 text-gray-700 font-medium px-2 rounded -mx-2">
                                <span className="pl-6">Cash Paid for Employees (Wages & Deductions)</span>
                                <span>{formatRp(data.outflows.payroll)}</span>
                            </div>

                            <div className="flex justify-between items-center py-4 border-b-2 border-gray-300 font-bold text-gray-900">
                                <span className="pl-6">Total Cash Outflows</span>
                                <span>({formatRp(data.outflows.total)})</span>
                            </div>

                            <div className="py-6"></div>

                            {/* NET CASHFLOW */}
                            <div className="mt-4 p-6 rounded-xl border-l-[6px] shadow-sm flex flex-col items-center justify-center bg-gray-50 border-gray-800">
                                <span className="text-gray-500 font-bold uppercase tracking-wide text-sm mb-2">Net Cash Provided / (Used)</span>
                                <span className={`font-black text-4xl ${data.netCashflow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                    {data.netCashflow < 0 ? `(${formatRp(Math.abs(data.netCashflow))})` : formatRp(data.netCashflow)}
                                </span>
                            </div>

                            {/* Explanatory Note */}
                            <div className="mt-8 text-xs text-center text-gray-400 font-sans italic">
                                *This statement tracks actual cash movements during the period. It differs from the Income Statement as it includes Capital Expenditures (Assets) and ignores non-cash deductions.
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
