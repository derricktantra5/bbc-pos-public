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
            if (dateRange.from) {
                const d = dateRange.from;
                params.set("from", `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
            }
            if (dateRange.to) {
                const d = dateRange.to;
                params.set("to", `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
            }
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
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden print:shadow-none">
                    {/* Company Header — PT Tbk Format */}
                    <div className="px-12 pt-10 pb-6 border-b-2 border-gray-300 text-center space-y-1">
                        <p className="text-xs font-bold uppercase tracking-widest text-gray-500">PT BIG BREW COFFEE INDONESIA</p>
                        <h2 className="text-2xl font-black text-gray-900 uppercase tracking-wide">LAPORAN LABA RUGI KOMPREHENSIF</h2>
                        <p className="text-sm font-semibold text-gray-600">
                            Untuk Periode yang Berakhir pada {new Date(data.period.end).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                        </p>
                        <p className="text-xs text-gray-400 font-medium">(Dalam Rupiah Penuh)</p>
                    </div>

                    <div className="px-12 py-8 max-w-3xl mx-auto font-mono text-sm space-y-1">
                        {/* REVENUE */}
                        <div className="flex justify-between items-center py-2 border-b border-gray-200 mb-3">
                            <span className="font-black text-gray-900 uppercase tracking-wider text-xs">I. Pendapatan Usaha</span>
                        </div>

                        <div className="flex justify-between items-center py-1.5 pl-6 text-gray-700">
                            <span>Penjualan Bersih</span>
                            <span>{formatRp(data.revenue.gross)}</span>
                        </div>
                        {(data.revenue.discounts || 0) > 0 && (
                            <div className="flex justify-between items-center py-1.5 pl-6 text-gray-600">
                                <span>Diskon Penjualan</span>
                                <span className="text-red-600">({formatRp(data.revenue.discounts)})</span>
                            </div>
                        )}
                        <div className="flex justify-between items-center py-1.5 pl-6 text-gray-600 border-b border-dashed border-gray-200 pb-3">
                            <span className="italic text-xs">Harga Pokok Penjualan (HPP)</span>
                            <span className="text-red-600">({formatRp(data.revenue.cogs)})</span>
                        </div>

                        <div className="flex justify-between items-center py-3 pl-4 font-bold text-gray-800 bg-gray-50 rounded px-4 my-2">
                            <span>Laba Kotor</span>
                            <span>{formatRp(data.revenue.grossProfit)}</span>
                        </div>

                        {/* OPEX */}
                        <div className="flex justify-between items-center py-2 border-b border-gray-200 mt-6 mb-3">
                            <span className="font-black text-gray-900 uppercase tracking-wider text-xs">II. Beban Usaha (OPEX)</span>
                        </div>

                        <div className="flex justify-between items-center py-1.5 pl-6 text-gray-700">
                            <span>Beban Operasional (Utilitas, Sewa, dll.)</span>
                            <span>{formatRp(data.opex.operational)}</span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 pl-6 text-gray-700">
                            <span>Beban Pemasaran</span>
                            <span>{formatRp(data.opex.marketing)}</span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 pl-6 text-gray-700">
                            <span>Beban SDM (Manual)</span>
                            <span>{formatRp(data.opex.hr.manual)}</span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 pl-6 text-gray-700 border-b border-dashed border-gray-200 pb-3">
                            <span>Beban Gaji / Upah Karyawan</span>
                            <span>{formatRp(data.opex.hr.payroll)}</span>
                        </div>

                        <div className="flex justify-between items-center py-2 pl-6 font-semibold text-red-700">
                            <span>Jumlah Beban Usaha</span>
                            <span>({formatRp(data.opex.total)})</span>
                        </div>

                        {/* NET PROFIT */}
                        <div className="mt-6 pt-4 border-t-2 border-gray-400">
                            <div className={`flex justify-between items-center py-4 px-6 rounded-xl border-2 font-black text-xl mt-2 ${
                                data.netProfit >= 0
                                    ? 'bg-green-50 border-green-300 text-green-800'
                                    : 'bg-red-50 border-red-300 text-red-800'
                            }`}>
                                <span>LABA (RUGI) BERSIH PERIODE BERJALAN</span>
                                <span>
                                    {data.netProfit < 0 ? `(${formatRp(Math.abs(data.netProfit))})` : formatRp(data.netProfit)}
                                </span>
                            </div>
                        </div>

                        {/* Balance sheet note */}
                        <div className="mt-8 pt-6 border-t border-dashed border-gray-300">
                            <p className="text-xs text-gray-500 font-sans uppercase font-bold tracking-wider mb-2">Catatan — Pos Neraca (Non-L/R)</p>
                            <div className="bg-gray-50 p-4 rounded-lg text-xs space-y-2 text-gray-600 font-sans">
                                <div className="flex justify-between">
                                    <span>Pengeluaran Modal (Pembelian Aset Tetap)</span>
                                    <span className="font-mono">{formatRp(data.assetExpenditure)}</span>
                                </div>
                                <p className="italic text-gray-400 mt-2">*Pembelian aset dikapitalisasi pada neraca dan tidak dibebankan pada L/R periode berjalan.</p>
                            </div>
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
