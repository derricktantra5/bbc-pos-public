"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, RefreshCw, BarChart, DollarSign, Coffee } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import { usePosLocation } from "@/components/pos/PosLocationContext";
import { fetchApi } from "@/lib/apiConfig";

type ShiftReport = {
    date: string;
    totalRevenue: number;
    totalCups: number;
    transactionCount: number;
    breakdown: {
        CASH: number;
        EDC: number;
        GRABFOOD: number;
        GOFOOD: number;
        QRIS: number;
    };
};

export default function ShiftReportPage() {
    const [report, setReport] = useState<ShiftReport | null>(null);
    const [loading, setLoading] = useState(true);
    const [actualCash, setActualCash] = useState<number>(0);
    const [startingCashStr, setStartingCashStr] = useState<string>("0");
    const [isClosing, setIsClosing] = useState(false);
    
    const { showAlert, showConfirm } = useAlert();
    const { location } = usePosLocation();

    const fetchReport = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/pos/shift-report");
            if (!res.ok) throw new Error("Failed to fetch");
            const data = await res.json();
            setReport(data);
        } catch (error) {
            console.error(error);
            showAlert("Error loading shift report", { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setStartingCashStr(localStorage.getItem("bbc_shift_starting_cash") || "0");
        fetchReport();
    }, []);

    const handlePrint = () => {
        // MVP: Just trigger the browser print dialog
        window.print();
    };

    const handleCloseShift = async () => {
        if (!location?.id) {
            showAlert("Location context is missing. Cannot close shift.", { type: "error" });
            return;
        }

        const expectedCashWithSales = Number(startingCashStr) + (report?.breakdown?.CASH || 0);
        const discrepancy = actualCash - expectedCashWithSales;
        const discrepancyText = discrepancy !== 0 
            ? `\n\n⚠️ There is a cash discrepancy of Rp ${discrepancy.toLocaleString("id-ID")}.` 
            : "";

        const confirmed = await showConfirm(
            `Are you sure you want to close this shift? Make sure you have counted the physical cash.${discrepancyText}`,
            { title: "Close Shift", destructive: true }
        );
        if (!confirmed) return;

        setIsClosing(true);
        try {
            const payload = {
                locationId: location.id,
                openedAt: localStorage.getItem("bbc_shift_opened_at") || new Date().toISOString(),
                expectedCash: expectedCashWithSales, 
                actualCash: actualCash
            };

            const res = await fetchApi("/api/pos/close-shift", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error("API failed");

            localStorage.removeItem("bbc_shift_status");
            localStorage.removeItem("bbc_shift_opened_at");
            localStorage.removeItem("bbc_shift_starting_cash");
            
            showAlert("Shift closed successfully. Data recorded.", { type: "success" });
            window.location.href = "/pos"; 
        } catch (error) {
            console.error(error);
            showAlert("Error closing shift. Please try again.", { type: "error" });
        } finally {
            setIsClosing(false);
        }
    };

    return (
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50 h-full print:bg-white print:p-0">
            <div className="max-w-4xl mx-auto space-y-6">

                {/* Header (Hidden in Print) */}
                <header className="flex justify-between items-center print:hidden">
                    <div className="flex items-center gap-4">
                        <Link href="/pos" className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                            <ArrowLeft className="w-5 h-5 text-gray-700" />
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold font-open-sauce text-bbc-primary">End of Shift Report</h1>
                            <p className="text-sm text-gray-600">Reconcile cash and digital payments</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={fetchReport} className="flex items-center gap-2 px-4 py-2 bg-white text-gray-700 border border-gray-300 rounded-lg hover:bg-white/60 font-bold shadow-sm transition-all text-sm">
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
                        </button>
                        <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 font-bold shadow-sm transition-all text-sm">
                            <Printer className="w-4 h-4" /> Print
                        </button>
                    </div>
                </header>

                {/* Print Header (Visible only in Print) */}
                <div className="hidden print:block text-center border-b-2 border-dashed border-gray-300 pb-4 mb-4">
                    <h1 className="text-2xl font-bold uppercase tracking-widest font-mono">BBC POS</h1>
                    <p className="text-sm font-mono mt-1">End of Shift Summary</p>
                    <p className="text-sm font-mono">{new Date().toLocaleString()}</p>
                </div>

                {loading ? (
                    <div className="flex justify-center py-20 print:hidden">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-bbc-primary"></div>
                    </div>
                ) : !report ? (
                    <div className="text-center py-20 text-gray-500 font-medium">No data available.</div>
                ) : (
                    <div className="space-y-6">

                        {/* Top KPIs */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:grid-cols-3 print:gap-2">
                            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-center print:border-black print:shadow-none">
                                <div className="flex items-center gap-2 text-gray-500 font-bold text-sm uppercase tracking-wider mb-2">
                                    <BarChart className="w-4 h-4 text-bbc-primary print:text-black" />
                                    Gross Revenue
                                </div>
                                <span className="text-3xl font-bold text-gray-900 font-open-sauce">Rp {report.totalRevenue.toLocaleString("id-ID")}</span>
                                <span className="text-xs text-gray-400 mt-2">{report.transactionCount} total transactions</span>
                            </div>

                            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-center print:border-black print:shadow-none">
                                <div className="flex items-center gap-2 text-gray-500 font-bold text-sm uppercase tracking-wider mb-2">
                                    <DollarSign className="w-4 h-4 text-green-500 print:text-black" />
                                    Cash Drawer Expected
                                </div>
                                <span className="text-3xl font-bold text-green-600 font-open-sauce print:text-black">Rp {report.breakdown?.CASH?.toLocaleString("id-ID") || 0}</span>
                                <span className="text-xs text-gray-400 mt-2">Only physical cash transactions</span>
                            </div>

                            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-center print:border-black print:shadow-none">
                                <div className="flex items-center gap-2 text-gray-500 font-bold text-sm uppercase tracking-wider mb-2">
                                    <Coffee className="w-4 h-4 text-orange-500 print:text-black" />
                                    Total Items Sold
                                </div>
                                <span className="text-3xl font-bold text-gray-900 font-open-sauce">{report.totalCups}</span>
                                <span className="text-xs text-gray-400 mt-2">Cups / Pieces across all categories</span>
                            </div>
                        </div>

                        {/* Breakdown Grid */}
                        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden print:border-black print:shadow-none">
                            <div className="bg-gray-50 p-4 border-b border-gray-100 print:bg-transparent print:border-black">
                                <h3 className="font-bold text-gray-800 font-open-sauce flex items-center gap-2">
                                    Payment Breakdown
                                </h3>
                            </div>
                            <div className="p-0">
                                <table className="w-full text-left border-collapse">
                                    <tbody className="divide-y divide-gray-100 print:divide-black">
                                        <tr className="hover:bg-white/60">
                                            <td className="px-6 py-4 font-semibold text-gray-700">Cash</td>
                                            <td className="px-6 py-4 text-right font-bold text-gray-900">Rp {(report.breakdown?.CASH || 0).toLocaleString("id-ID")}</td>
                                        </tr>
                                        <tr className="hover:bg-white/60">
                                            <td className="px-6 py-4 font-semibold text-gray-700">EDC (Card)</td>
                                            <td className="px-6 py-4 text-right font-bold text-gray-900">Rp {(report.breakdown?.EDC || 0).toLocaleString("id-ID")}</td>
                                        </tr>
                                        <tr className="hover:bg-white/60">
                                            <td className="px-6 py-4 font-semibold text-gray-700">QRIS</td>
                                            <td className="px-6 py-4 text-right font-bold text-gray-900">Rp {(report.breakdown?.QRIS || 0).toLocaleString("id-ID")}</td>
                                        </tr>
                                        <tr className="hover:bg-white/60">
                                            <td className="px-6 py-4 font-semibold text-gray-700">GrabFood</td>
                                            <td className="px-6 py-4 text-right font-bold text-gray-900">Rp {(report.breakdown?.GRABFOOD || 0).toLocaleString("id-ID")}</td>
                                        </tr>
                                        <tr className="hover:bg-white/60">
                                            <td className="px-6 py-4 font-semibold text-gray-700">GoFood</td>
                                            <td className="px-6 py-4 text-right font-bold text-gray-900">Rp {(report.breakdown?.GOFOOD || 0).toLocaleString("id-ID")}</td>
                                        </tr>
                                        <tr className="bg-gray-50 print:bg-transparent font-bold">
                                            <td className="px-6 py-4 text-gray-900">TOTAL</td>
                                            <td className="px-6 py-4 text-right text-bbc-primary print:text-black">Rp {report.totalRevenue.toLocaleString("id-ID")}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Footer Print Only */}
                        <div className="hidden print:block text-center mt-8 font-mono text-sm">
                            <p>Cashier Signature:</p>
                            <div className="w-48 h-16 border-b border-black mx-auto mt-6"></div>
                        </div>

                        {/* Close Shift Action */}
                        <div className="pt-6 print:hidden border-t-2 border-dashed border-gray-200 mt-6 mt-6">
                            <div className="bg-orange-50 p-6 rounded-xl border border-orange-200 mb-6">
                                <label className="block text-lg font-bold text-orange-900 mb-2 font-open-sauce">
                                    Physical Cash Count (Rp)
                                </label>
                                <p className="text-sm text-orange-800 mb-4 bg-orange-100 p-3 rounded-lg border border-orange-200">
                                    Count physical cash in the drawer. Minimum Expected Cash: <span className="font-bold">Rp {((Number(startingCashStr) || 0) + (report?.breakdown?.CASH || 0)).toLocaleString("id-ID")}</span>
                                </p>
                                <input 
                                    type="number" 
                                    value={actualCash || ""} 
                                    onChange={e => setActualCash(Number(e.target.value) || 0)}
                                    className="w-full text-2xl font-bold font-mono text-center border-2 border-orange-300 rounded-xl p-4 focus:outline-none focus:ring-4 focus:ring-orange-500/20 focus:border-orange-500 transition-all text-orange-900"
                                    placeholder="0"
                                />
                            </div>

                            <button onClick={handleCloseShift} disabled={isClosing || actualCash === 0} className="w-full py-5 bg-red-500 text-white rounded-xl font-bold text-xl shadow-md hover:bg-red-600 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed">
                                {isClosing ? "Closing Shift..." : "Verify & Close Shift"}
                            </button>
                            <p className="text-center text-xs text-gray-400 mt-4 font-medium">Closing the shift will record this session to the system and lock the terminal.</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
