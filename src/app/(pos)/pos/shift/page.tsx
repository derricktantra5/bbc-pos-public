"use client";

import { useState, useEffect } from "react";
import { Printer, RefreshCw, BarChart, Coffee, CreditCard, ListOrdered } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import { usePosLocation } from "@/components/pos/PosLocationContext";
import { fetchApi } from "@/lib/apiConfig";
import PosPageHeader from "@/components/pos/PosPageHeader";

type TopItem = { name: string; qty: number; total: number };

type ShiftReport = {
    date: string;
    totalRevenue: number;
    totalItems: number;
    transactionCount: number;
    breakdown: Record<string, number>;
    topItems: TopItem[];
};

const METHOD_LABELS: Record<string, string> = {
    EDC_BCA: "EDC BCA",
    EDC_MANDIRI: "EDC Mandiri",
    BARISTA: "Barista",
    GRABFOOD: "GrabFood",
    GOFOOD: "GoFood",
    QRIS: "QRIS",
    EDC: "EDC (Legacy)",
    CASH: "Cash (Legacy)",
};

const VISIBLE_METHODS = ["EDC_BCA", "EDC_MANDIRI", "BARISTA", "GRABFOOD", "GOFOOD", "QRIS", "EDC", "CASH"];

export default function ShiftReportPage() {
    const [report, setReport] = useState<ShiftReport | null>(null);
    const [loading, setLoading] = useState(true);
    const [isClosing, setIsClosing] = useState(false);

    const { showAlert, showConfirm } = useAlert();
    const { location } = usePosLocation();

    const fetchReport = async () => {
        setLoading(true);
        try {
            const openedAt = localStorage.getItem("bbc_shift_opened_at");
            const params = new URLSearchParams();
            if (location?.id) params.append("locationId", location.id);
            if (openedAt) params.append("openedAt", openedAt);
            const res = await fetch(`/api/pos/shift-report?${params.toString()}`);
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
        fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleCloseShift = async () => {
        if (!location?.id) {
            showAlert("Location context is missing. Cannot close shift.", { type: "error" });
            return;
        }

        const confirmed = await showConfirm(
            `Are you sure you want to close this shift? This will end the current session and lock the terminal.`,
            { title: "Close Shift", destructive: true }
        );
        if (!confirmed) return;

        setIsClosing(true);
        try {
            const shiftType = localStorage.getItem("bbc_shift_type") || "PAGI";
            const payload = {
                locationId: location.id,
                openedAt: localStorage.getItem("bbc_shift_opened_at") || new Date().toISOString(),
                startingCash: 0,
                expectedCash: report?.totalRevenue || 0,
                actualCash: 0,
                shiftType,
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
            localStorage.removeItem("bbc_shift_type");

            showAlert("Shift closed successfully. Data recorded.", { type: "success" });
            window.location.href = "/pos";
        } catch (error) {
            console.error(error);
            showAlert("Error closing shift. Please try again.", { type: "error" });
        } finally {
            setIsClosing(false);
        }
    };

    const nonZeroMethods = VISIBLE_METHODS.filter(m => report && (report.breakdown[m] || 0) > 0);

    return (
        <div className="flex flex-col h-full bg-gray-50 print:bg-white">
            <div className="print:hidden">
                <PosPageHeader
                    title="End of Shift Report"
                    subtitle="Reconcile payments and review sales summary"
                    actions={
                        <>
                            <button onClick={fetchReport} className="flex items-center gap-2 px-4 py-2 bg-white/15 text-white rounded-lg hover:bg-white/25 font-bold transition-all text-sm border border-white/20">
                                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
                            </button>
                            <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 font-bold shadow-sm transition-all text-sm">
                                <Printer className="w-4 h-4" /> Print
                            </button>
                        </>
                    }
                />
            </div>

            <div className="flex-1 overflow-y-auto p-6 print:p-0">
                <div className="max-w-4xl mx-auto space-y-6">

                    {/* Print Header */}
                    <div className="hidden print:block text-center border-b-2 border-dashed border-gray-300 pb-4 mb-4">
                        <h1 className="text-2xl font-bold uppercase tracking-widest font-mono">BBC POS — Shift Report</h1>
                        <p className="text-sm font-mono mt-1">{new Date().toLocaleString("id-ID")}</p>
                    </div>

                    {loading ? (
                        <div className="flex justify-center py-20 print:hidden">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-bbc-primary"></div>
                        </div>
                    ) : !report ? (
                        <div className="text-center py-20 text-gray-500 font-medium">No data available.</div>
                    ) : (
                        <div className="space-y-6">

                            {/* KPIs */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:grid-cols-3 print:gap-2">
                                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm print:border-black print:shadow-none">
                                    <div className="flex items-center gap-2 text-gray-500 font-bold text-sm uppercase tracking-wider mb-2">
                                        <BarChart className="w-4 h-4 text-bbc-primary" /> Gross Revenue
                                    </div>
                                    <span className="text-3xl font-bold text-gray-900">Rp {report.totalRevenue.toLocaleString("id-ID")}</span>
                                    <span className="text-xs text-gray-400 mt-2 block">{report.transactionCount} transactions</span>
                                </div>

                                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm print:border-black print:shadow-none">
                                    <div className="flex items-center gap-2 text-gray-500 font-bold text-sm uppercase tracking-wider mb-2">
                                        <CreditCard className="w-4 h-4 text-indigo-500" /> Digital Payments
                                    </div>
                                    <span className="text-3xl font-bold text-indigo-600">
                                        Rp {((report.breakdown.EDC_BCA || 0) + (report.breakdown.EDC_MANDIRI || 0) + (report.breakdown.QRIS || 0)).toLocaleString("id-ID")}
                                    </span>
                                    <span className="text-xs text-gray-400 mt-2 block">BCA + Mandiri + QRIS</span>
                                </div>

                                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm print:border-black print:shadow-none">
                                    <div className="flex items-center gap-2 text-gray-500 font-bold text-sm uppercase tracking-wider mb-2">
                                        <Coffee className="w-4 h-4 text-orange-500" /> Total Items Sold
                                    </div>
                                    <span className="text-3xl font-bold text-gray-900">{report.totalItems}</span>
                                    <span className="text-xs text-gray-400 mt-2 block">Cups &amp; pieces, all categories</span>
                                </div>
                            </div>

                            {/* Payment Breakdown */}
                            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden print:border-black">
                                <div className="bg-gray-50 p-4 border-b border-gray-100 flex items-center gap-2 print:bg-transparent">
                                    <CreditCard className="w-4 h-4 text-bbc-primary" />
                                    <h3 className="font-bold text-gray-800">Payment Method Breakdown</h3>
                                </div>
                                <table className="w-full text-left border-collapse">
                                    <tbody className="divide-y divide-gray-100 print:divide-black">
                                        {VISIBLE_METHODS.map(method => {
                                            const val = report.breakdown[method] || 0;
                                            if (val === 0 && !nonZeroMethods.includes(method)) return null;
                                            return (
                                                <tr key={method} className={`hover:bg-gray-50 ${val === 0 ? "opacity-40" : ""}`}>
                                                    <td className="px-6 py-3.5 font-semibold text-gray-700">{METHOD_LABELS[method] || method}</td>
                                                    <td className="px-6 py-3.5 text-right font-bold text-gray-900">Rp {val.toLocaleString("id-ID")}</td>
                                                </tr>
                                            );
                                        })}
                                        <tr className="bg-bbc-primary/5 font-bold border-t-2 border-bbc-primary/20">
                                            <td className="px-6 py-4 text-bbc-primary font-black uppercase tracking-wide text-sm">TOTAL</td>
                                            <td className="px-6 py-4 text-right text-bbc-primary font-black text-lg">Rp {report.totalRevenue.toLocaleString("id-ID")}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            {/* Items Sold */}
                            {report.topItems && report.topItems.length > 0 && (
                                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden print:border-black">
                                    <div className="bg-gray-50 p-4 border-b border-gray-100 flex items-center gap-2 print:bg-transparent">
                                        <ListOrdered className="w-4 h-4 text-bbc-primary" />
                                        <h3 className="font-bold text-gray-800">Top Items Sold This Shift</h3>
                                    </div>
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-gray-50/50 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                                                <th className="px-6 py-3">#</th>
                                                <th className="px-6 py-3">Product</th>
                                                <th className="px-6 py-3 text-center">Qty</th>
                                                <th className="px-6 py-3 text-right">Revenue</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {report.topItems.map((item, i) => (
                                                <tr key={item.name} className="hover:bg-gray-50">
                                                    <td className="px-6 py-3 text-gray-400 font-mono text-sm">{i + 1}</td>
                                                    <td className="px-6 py-3 font-semibold text-gray-800">{item.name}</td>
                                                    <td className="px-6 py-3 text-center">
                                                        <span className="inline-block px-2.5 py-0.5 bg-orange-100 text-orange-700 rounded-full font-bold text-xs">{item.qty}×</span>
                                                    </td>
                                                    <td className="px-6 py-3 text-right font-semibold text-gray-700">Rp {item.total.toLocaleString("id-ID")}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {/* Print signature block */}
                            <div className="hidden print:block text-center mt-10 font-mono text-sm">
                                <p className="mb-8">Cashier Signature:</p>
                                <div className="w-48 h-16 border-b border-black mx-auto"></div>
                            </div>

                            {/* Close Shift */}
                            <div className="pt-6 print:hidden border-t-2 border-dashed border-gray-200">
                                <button onClick={handleCloseShift} disabled={isClosing} className="w-full py-5 bg-red-500 text-white rounded-xl font-bold text-xl shadow-md hover:bg-red-600 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed">
                                    {isClosing ? "Closing Shift..." : "Close Shift"}
                                </button>
                                <p className="text-center text-xs text-gray-400 mt-4 font-medium">Closing the shift records this session and locks the terminal.</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
