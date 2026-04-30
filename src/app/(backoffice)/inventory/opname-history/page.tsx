"use client";

import { useState, useEffect } from "react";
import { ClipboardCheck, ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";

type OpnameSummary = {
    date: string;
    location: string;
    totalItems: number;
    diffItems: number;
};

type OpnameRecord = {
    id: string;
    systemQty: number;
    physicalQty: number;
    difference: number;
    date: string;
    inventoryItem: { name: string; unit: string; purchaseUnit: string | null; type: string };
    location: { name: string };
};

export default function OpnameHistoryPage() {
    const [summaries, setSummaries] = useState<OpnameSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [expandedDate, setExpandedDate] = useState<string | null>(null);
    const [records, setRecords] = useState<OpnameRecord[]>([]);
    const [recordsLoading, setRecordsLoading] = useState(false);
    const [filter, setFilter] = useState<"all" | "diff">("all");

    useEffect(() => {
        fetch("/api/inventory/opname-history")
            .then(r => r.json())
            .then(data => { setSummaries(data); setLoading(false); })
            .catch(() => setLoading(false));
    }, []);

    const toggleDate = async (date: string) => {
        if (expandedDate === date) {
            setExpandedDate(null);
            setRecords([]);
            return;
        }
        setExpandedDate(date);
        setRecordsLoading(true);
        try {
            const res = await fetch(`/api/inventory/opname-history?date=${date}`);
            const data = await res.json();
            setRecords(data);
        } catch {
            setRecords([]);
        } finally {
            setRecordsLoading(false);
        }
    };

    const filteredRecords = filter === "diff"
        ? records.filter(r => r.difference !== 0)
        : records;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary flex items-center gap-3">
                    <ClipboardCheck className="w-8 h-8" />
                    Riwayat Stock Opname
                </h1>
                <p className="text-gray-500 text-sm mt-1">
                    Lihat history stock opname harian, bandingkan stok sistem vs fisik.
                </p>
            </div>

            {/* Summary Cards */}
            {loading ? (
                <div className="bg-white rounded-xl p-8 text-center text-gray-400 shadow-sm border border-gray-200">Memuat data...</div>
            ) : summaries.length === 0 ? (
                <div className="bg-white rounded-xl p-8 text-center text-gray-400 shadow-sm border border-gray-200">Belum ada data opname.</div>
            ) : (
                <div className="space-y-3">
                    {summaries.map((s) => (
                        <div key={s.date} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                            {/* Summary Row */}
                            <button
                                onClick={() => toggleDate(s.date)}
                                className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
                            >
                                <div className="flex items-center gap-4">
                                    <div className={`p-2.5 rounded-xl ${s.diffItems > 0 ? "bg-orange-100" : "bg-green-100"}`}>
                                        {s.diffItems > 0
                                            ? <AlertTriangle className="w-5 h-5 text-orange-600" />
                                            : <CheckCircle2 className="w-5 h-5 text-green-600" />
                                        }
                                    </div>
                                    <div className="text-left">
                                        <p className="font-bold text-gray-900">
                                            {format(new Date(s.date), "EEEE, dd MMMM yyyy", { locale: localeId })}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            {s.location} · {s.totalItems} item dicek
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    {s.diffItems > 0 && (
                                        <span className="text-xs font-bold bg-orange-100 text-orange-700 px-2.5 py-1 rounded-full">
                                            {s.diffItems} selisih
                                        </span>
                                    )}
                                    {expandedDate === s.date
                                        ? <ChevronUp className="w-5 h-5 text-gray-400" />
                                        : <ChevronDown className="w-5 h-5 text-gray-400" />
                                    }
                                </div>
                            </button>

                            {/* Expanded Detail */}
                            {expandedDate === s.date && (
                                <div className="border-t border-gray-100">
                                    {/* Filter tabs */}
                                    <div className="px-6 py-3 bg-gray-50 flex gap-2">
                                        <button
                                            onClick={() => setFilter("all")}
                                            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${filter === "all" ? "bg-bbc-primary text-white" : "bg-white text-gray-600 border border-gray-200"}`}
                                        >
                                            Semua ({records.length})
                                        </button>
                                        <button
                                            onClick={() => setFilter("diff")}
                                            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${filter === "diff" ? "bg-orange-500 text-white" : "bg-white text-gray-600 border border-gray-200"}`}
                                        >
                                            Selisih ({records.filter(r => r.difference !== 0).length})
                                        </button>
                                    </div>

                                    {recordsLoading ? (
                                        <div className="px-6 py-6 text-center text-gray-400 text-sm">Memuat detail...</div>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-sm">
                                                <thead className="bg-gray-50 border-b border-gray-200">
                                                    <tr>
                                                        <th className="text-left px-5 py-2.5 font-semibold text-gray-600">Bahan</th>
                                                        <th className="text-center px-4 py-2.5 font-semibold text-gray-600">Tipe</th>
                                                        <th className="text-right px-4 py-2.5 font-semibold text-gray-600">Sistem</th>
                                                        <th className="text-right px-4 py-2.5 font-semibold text-gray-600">Fisik</th>
                                                        <th className="text-right px-4 py-2.5 font-semibold text-gray-600">Selisih</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {filteredRecords.map((r) => (
                                                        <tr key={r.id} className={`hover:bg-gray-50 ${r.difference !== 0 ? "bg-orange-50/50" : ""}`}>
                                                            <td className="px-5 py-2.5">
                                                                <p className="font-medium text-gray-900">{r.inventoryItem.name}</p>
                                                                <p className="text-[10px] text-gray-400 uppercase">{r.inventoryItem.purchaseUnit || r.inventoryItem.unit}</p>
                                                            </td>
                                                            <td className="px-4 py-2.5 text-center">
                                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                                    r.inventoryItem.type === "INGREDIENT" ? "bg-blue-100 text-blue-700" :
                                                                    r.inventoryItem.type === "SEMI_FINISHED" ? "bg-purple-100 text-purple-700" :
                                                                    r.inventoryItem.type === "SUPPLY" ? "bg-gray-100 text-gray-600" :
                                                                    "bg-amber-100 text-amber-700"
                                                                }`}>{r.inventoryItem.type}</span>
                                                            </td>
                                                            <td className="px-4 py-2.5 text-right font-mono text-gray-600">
                                                                {r.systemQty % 1 === 0 ? r.systemQty : r.systemQty.toFixed(2)}
                                                            </td>
                                                            <td className="px-4 py-2.5 text-right font-mono font-bold text-gray-900">
                                                                {r.physicalQty % 1 === 0 ? r.physicalQty : r.physicalQty.toFixed(2)}
                                                            </td>
                                                            <td className={`px-4 py-2.5 text-right font-mono font-bold ${
                                                                r.difference > 0 ? "text-green-600" :
                                                                r.difference < 0 ? "text-red-600" :
                                                                "text-gray-400"
                                                            }`}>
                                                                {r.difference > 0 ? "+" : ""}{r.difference % 1 === 0 ? r.difference : r.difference.toFixed(2)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
