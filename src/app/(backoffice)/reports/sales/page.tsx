"use client";

import React, { useEffect, useState } from "react";
import { BadgeDollarSign, RefreshCw, AlertCircle, ShoppingBag, Coffee, ArrowUpRight } from "lucide-react";
import DateRangePicker, { DateRange } from "@/components/ui/DateRangePicker";
import { startOfMonth, endOfMonth } from "date-fns";

export default function SalesReportPage() {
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
            
            const res = await fetch(`/api/reports/sales?${params.toString()}`);
            if (!res.ok) throw new Error("Failed to fetch sales report");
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

    return (
        <div className="space-y-6 max-w-6xl mx-auto">
            <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-100 text-purple-600 rounded-xl">
                        <BadgeDollarSign className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Sales Report</h1>
                        <p className="text-gray-600 mt-1">Comprehensive business performance</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <DateRangePicker
                        value={dateRange}
                        onChange={setDateRange}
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
                <div className="space-y-6">
                    {/* Top Level KPIs */}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                        {/* NET SALES — Main KPI */}
                        <div className="col-span-2 bg-gradient-to-br from-bbc-primary to-bbc-primary/80 p-6 rounded-2xl shadow-md text-white">
                            <p className="text-sm font-semibold uppercase tracking-wide opacity-80">Net Sales</p>
                            <p className="text-3xl font-black mt-1">{formatRp(data.overview.netSales)}</p>
                            {data.overview.totalDiscount > 0 && (
                                <p className="text-xs mt-2 opacity-70">Diskon: {formatRp(data.overview.totalDiscount)}</p>
                            )}
                        </div>
                        {/* Gross Sales */}
                        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Gross Sales</p>
                            <p className="text-xl font-black text-gray-900 mt-1">{formatRp(data.overview.totalGross)}</p>
                        </div>
                        {/* Transactions */}
                        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Transactions</p>
                            <p className="text-xl font-black text-gray-900 mt-1">{data.overview.totalTransactions.toLocaleString("id-ID")}</p>
                        </div>
                        {/* Avg per Transaction */}
                        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Avg / Transaction</p>
                            <p className="text-xl font-black text-gray-900 mt-1">{formatRp(data.overview.avgPerTransaction)}</p>
                        </div>
                        {/* Cups Sold */}
                        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Cups Sold</p>
                            <p className="text-xl font-black text-gray-900 mt-1">{data.overview.totalCups.toLocaleString("id-ID")}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Breakdown by Category & Payment */}
                        <div className="space-y-6 lg:col-span-1">
                            {/* Categories */}
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                                <div className="p-5 border-b border-gray-100 bg-gray-50/50">
                                    <h3 className="font-bold text-gray-800">Sales by Category</h3>
                                </div>
                                <div className="space-y-6">
                                    {data.categorySummary.map((cat: any) => (
                                        <div key={cat.name} className="flex justify-between items-center p-3 hover:bg-white/60 rounded-lg transition-colors">
                                            <div>
                                                <p className="font-semibold text-gray-900">{cat.name}</p>
                                                <p className="text-xs text-gray-500">{cat.quantity} items sold</p>
                                            </div>
                                            <span className="font-bold text-gray-900">{formatRp(cat.revenue)}</span>
                                        </div>
                                    ))}
                                    {data.categorySummary.length === 0 && (
                                        <div className="p-6 text-center text-gray-500 text-sm">No sales data found.</div>
                                    )}
                                </div>
                            </div>

                            {/* Payment Methods */}
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                                <div className="p-5 border-b border-gray-100 bg-gray-50/50">
                                    <h3 className="font-bold text-gray-800">Sales by Payment Method</h3>
                                </div>
                                <div className="space-y-6">
                                    {data.paymentSummary.map((pay: any) => (
                                        <div key={pay.method} className="flex justify-between items-center p-3 hover:bg-white/60 rounded-lg transition-colors">
                                            <div>
                                                <p className="font-semibold text-gray-900">{pay.method}</p>
                                                <p className="text-xs text-gray-500">{pay.count} transactions</p>
                                            </div>
                                            <span className="font-bold text-gray-900">{formatRp(pay.revenue)}</span>
                                        </div>
                                    ))}
                                    {data.paymentSummary.length === 0 && (
                                        <div className="p-6 text-center text-gray-500 text-sm">No sales data found.</div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Top Products Table */}
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden lg:col-span-2 flex flex-col">
                            <div className="p-5 border-b border-gray-100 bg-gray-50/50">
                                <h3 className="font-bold text-gray-800">Top Performing Products</h3>
                            </div>
                            <div className="overflow-x-auto flex-1">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50 border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wider">
                                            <th className="px-6 py-4 font-semibold">Product Name</th>
                                            <th className="px-6 py-4 font-semibold">Category</th>
                                            <th className="px-6 py-4 font-semibold text-right">Qty Sold</th>
                                            <th className="px-6 py-4 font-semibold text-right">Revenue Generated</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200/50">
                                        {data.topProducts.map((prod: any) => (
                                            <tr key={prod.id} className="hover:bg-white/60 transition-colors">
                                                <td className="px-6 py-4 font-bold text-gray-900">
                                                    {prod.name}
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-600">
                                                    {prod.category}
                                                </td>
                                                <td className="px-6 py-4 text-right font-medium text-gray-900">
                                                    {prod.quantity}
                                                </td>
                                                <td className="px-6 py-4 text-right font-bold text-bbc-primary whitespace-nowrap">
                                                    {formatRp(prod.revenue)}
                                                </td>
                                            </tr>
                                        ))}
                                        {data.topProducts.length === 0 && (
                                            <tr>
                                                <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                                                    No products sold in this period.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
