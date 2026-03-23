"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Clock, MapPin, Receipt, CircleDollarSign, ArrowUpRight, Search } from "lucide-react";

export default function ShiftLogsPage() {
    const [shifts, setShifts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        const fetchShifts = async () => {
            try {
                // Fetching all shifts (no location specific query)
                const res = await fetch("/api/pos/shifts");
                if (res.ok) {
                    const data = await res.json();
                    setShifts(data);
                }
            } catch (err) {
                console.error("Failed to load shift logs", err);
            } finally {
                setLoading(false);
            }
        };

        fetchShifts();
    }, []);

    const filteredShifts = shifts.filter((shift: any) => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        return (
            shift.employee?.name?.toLowerCase().includes(query) ||
            shift.location?.name?.toLowerCase().includes(query) ||
            shift.id.toLowerCase().includes(query)
        );
    });

    const formatRupiah = (val: number | null | undefined) => {
        if (val == null) return "Rp0";
        return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(val);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100 gap-4">
                <div className="flex-1">
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Riwayat Shift (POS Logs)</h1>
                    <p className="text-gray-500 text-sm mt-1">Pantau buka/tutup kasir, ringkasan transaksi, dan rekonsiliasi kas tunai per shift.</p>
                </div>
                <div className="relative w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input
                        type="text"
                        placeholder="Cari karyawan, lokasi..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-bbc-primary/20 focus:border-bbc-primary outline-none transition-all"
                    />
                </div>
            </div>

            <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden mt-6">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <th className="px-6 py-4">Status & Waktu</th>
                                <th className="px-6 py-4">Kasir / Lokasi</th>
                                <th className="px-6 py-4 text-center">Trx & Items</th>
                                <th className="px-6 py-4 text-right">Modal Awal</th>
                                <th className="px-6 py-4 text-right">Kas Akhir Aktual</th>
                                <th className="px-6 py-4 text-right">Perkiraan Sistem</th>
                                <th className="px-6 py-4 text-right">Selisih</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {loading ? (
                                <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500">Memuat log shift...</td></tr>
                            ) : filteredShifts.length === 0 ? (
                                <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-400 font-bold">Tidak ada riwayat shift yang ditemukan.</td></tr>
                            ) : filteredShifts.map((shift) => {
                                const isClosed = !!shift.closedAt;
                                const diff = isClosed && shift.actualEndingCash != null ? shift.actualEndingCash - (shift.expectedEndingCash || 0) : null;
                                const isDiff = diff != null && diff !== 0;

                                return (
                                    <tr key={shift.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-1.5 items-start">
                                                <span className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-widest rounded-full border ${isClosed ? "bg-gray-100/80 text-gray-600 border-gray-200" : "bg-green-100 text-green-700 border-green-200 animate-pulse"}`}>
                                                    {isClosed ? "Shift Ditutup" : "Aktif / Berjalan"}
                                                </span>
                                                <div className="flex items-center gap-1.5 mt-1 text-sm font-bold text-gray-900">
                                                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                                                    {format(new Date(shift.openedAt), "dd MMM yyyy, HH:mm")}
                                                </div>
                                                {shift.closedAt && (
                                                    <div className="flex items-center gap-1.5 pl-5 text-xs font-medium text-gray-500 relative">
                                                        <ArrowUpRight className="w-3 h-3 absolute left-[3px] text-gray-300" />
                                                        Ditutup: {format(new Date(shift.closedAt), "HH:mm")}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        
                                        <td className="px-6 py-4">
                                            <p className="font-bold text-gray-900 border-b border-gray-100 pb-1 mb-1 max-w-max">
                                                {shift.employee?.name || "Karyawan"}
                                            </p>
                                            <p className="text-[11px] font-bold text-bbc-primary uppercase tracking-wider flex items-center gap-1">
                                                <MapPin className="w-3 h-3" /> {shift.location?.name || "-"}
                                            </p>
                                        </td>
                                        
                                        <td className="px-6 py-4 text-center align-top">
                                            <div className="inline-flex flex-col items-center bg-gray-50 border border-gray-200 rounded-lg p-2 min-w-[80px]">
                                                <span className="text-lg font-black text-gray-800">{shift.salesCount || 0}</span>
                                                <span className="text-[9px] uppercase tracking-widest font-bold text-gray-400 border-t border-gray-200 pt-1 mt-1 w-full flex items-center justify-center gap-1">
                                                    <Receipt className="w-3 h-3" /> Bills
                                                </span>
                                            </div>
                                        </td>
                                        
                                        <td className="px-6 py-4 text-right text-sm">
                                            <span className="font-medium text-gray-600">{formatRupiah(shift.startingCash)}</span>
                                        </td>
                                        
                                        <td className="px-6 py-4 text-right">
                                            {isClosed ? (
                                                <span className="font-black text-gray-900 text-sm bg-gray-100 px-2 py-1 rounded-md">{formatRupiah(shift.actualEndingCash)}</span>
                                            ) : (
                                                <span className="text-xs text-gray-400 italic">Berjalan</span>
                                            )}
                                        </td>
                                        
                                        <td className="px-6 py-4 text-right text-sm">
                                            {isClosed ? (
                                                <span className="font-medium text-gray-500">{formatRupiah(shift.expectedEndingCash)}</span>
                                            ) : (
                                                <span className="text-xs text-transparent">-</span>
                                            )}
                                        </td>
                                        
                                        <td className="px-6 py-4 text-right">
                                            {isClosed ? (
                                                isDiff ? (
                                                    <span className={`px-2 py-1 rounded text-xs font-black tracking-wider ${diff > 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                                                        {diff > 0 ? "+" : ""}{formatRupiah(diff)}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs font-bold text-gray-400 flex items-center justify-end gap-1">
                                                        <CircleDollarSign className="w-3.5 h-3.5" /> Balance
                                                    </span>
                                                )
                                            ) : (
                                                <span className="text-xs text-transparent">-</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
