"use client";

import { useState, useEffect } from "react";
import { Wallet, ChevronDown, ChevronUp, Printer, CheckSquare, Square, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import { format, startOfMonth, endOfMonth, subMonths, addMonths } from "date-fns";
import { id as localeId } from "date-fns/locale";

type AttendanceDetail = { date: string; shiftName: string; multiplier: number; latePenalty: number; lateMinutes: number };

type PayrollPreview = {
    employeeId: string;
    employeeName: string;
    position: string;
    wageType: string;
    shiftRate: number;
    shiftsWorked: number;
    shiftEarnings: number;
    mealAllowance: number;
    transportAllowance: number;
    revenueBonusAmount: number;
    punctualityBonusAmount: number;
    tunjangan: number;
    totalEarnings: number;
    totalLateDeduction: number;
    lateCount: number;
    unpaidKasbonBalance: number;
    totalCashAdvanceDeduction: number;
    netSalary: number;
    attendanceDetails: AttendanceDetail[];
};

const fRp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const fRpShort = (n: number) => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
    return String(Math.round(n));
};

const POS_COLORS: Record<string, string> = {
    HEADBAR: "bg-purple-100 text-purple-700",
    FULLTIME: "bg-blue-100 text-blue-700",
    PARTTIME: "bg-amber-100 text-amber-700",
};

export default function PayrollPage() {
    const { showAlert, showConfirm } = useAlert();
    const [previews, setPreviews] = useState<PayrollPreview[]>([]);
    const [loading, setLoading] = useState(true);
    const [paying, setPaying] = useState(false);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const [monthDate, setMonthDate] = useState(new Date());
    const [paidIds, setPaidIds] = useState<Set<string>>(new Set());

    const periodStart = format(startOfMonth(monthDate), "yyyy-MM-dd");
    const periodEnd = format(new Date() < endOfMonth(monthDate) ? new Date() : endOfMonth(monthDate), "yyyy-MM-dd");

    const fetchPreview = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/payroll/preview?periodStart=${periodStart}&periodEnd=${periodEnd}`);
            if (!res.ok) throw new Error("Failed to fetch preview");
            const data = await res.json();
            setPreviews(data);
            // Auto-select all with netSalary > 0
            setSelected(new Set(data.filter((p: PayrollPreview) => p.netSalary > 0).map((p: PayrollPreview) => p.employeeId)));
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    // Check which employees already have payroll for this period
    const fetchExistingPayrolls = async () => {
        try {
            const res = await fetch("/api/payroll");
            if (!res.ok) return;
            const payrolls = await res.json();
            const ids = new Set<string>();
            for (const p of payrolls) {
                const pStart = format(new Date(p.periodStart), "yyyy-MM-dd");
                const pEnd = format(new Date(p.periodEnd), "yyyy-MM-dd");
                if (pStart === periodStart && pEnd === periodEnd) {
                    ids.add(p.employeeId);
                }
            }
            setPaidIds(ids);
        } catch { /* ignore */ }
    };

    useEffect(() => {
        fetchPreview();
        fetchExistingPayrolls();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [periodStart, periodEnd]);

    const toggleSelect = (id: string) => {
        setSelected(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const expandAll = () => setExpanded(new Set(previews.map(p => p.employeeId)));
    const collapseAll = () => setExpanded(new Set());

    const toggleExpanded = (id: string) => {
        setExpanded(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const selectAll = () => {
        const unpaidIds = previews.filter(p => !paidIds.has(p.employeeId) && p.netSalary > 0).map(p => p.employeeId);
        setSelected(new Set(unpaidIds));
    };
    const deselectAll = () => setSelected(new Set());

    const selectedPreviews = previews.filter(p => selected.has(p.employeeId) && !paidIds.has(p.employeeId));
    const totalNet = selectedPreviews.reduce((sum, p) => sum + p.netSalary, 0);

    const handleBulkPay = async () => {
        if (selectedPreviews.length === 0) {
            showAlert("Pilih minimal 1 karyawan.", { type: "warning" });
            return;
        }

        const confirmed = await showConfirm(
            `Bayar gaji ${selectedPreviews.length} karyawan senilai ${fRp(totalNet)}?\nPeriode: ${periodStart} s/d ${periodEnd}`,
            { title: "Konfirmasi Pembayaran Gaji" }
        );
        if (!confirmed) return;

        setPaying(true);
        try {
            const res = await fetch("/api/payroll/bulk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    periodStart,
                    periodEnd,
                    employeeIds: selectedPreviews.map(p => p.employeeId),
                }),
            });

            if (!res.ok) {
                const d = await res.json();
                throw new Error(d.error || "Gagal bayar gaji");
            }

            const payrolls = await res.json();
            showAlert(`${payrolls.length} slip gaji berhasil dibuat!`, { type: "success" });

            // Print all slips
            printBulkSlips(payrolls);

            // Refresh
            fetchPreview();
            fetchExistingPayrolls();
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setPaying(false);
        }
    };

    const printBulkSlips = (payrolls: any[]) => {
        const win = window.open("", "_blank");
        if (!win) return;

        const slips = payrolls.map(pr => `
            <div style="page-break-after: always; padding: 40px;">
                <div style="text-align:center;margin-bottom:30px;border-bottom:2px solid #eee;padding-bottom:15px;">
                    <div style="font-size:22px;font-weight:bold;">BBC Cafe - Slip Gaji</div>
                    <div style="color:#666;font-size:13px;">Periode: ${format(new Date(pr.periodStart), "dd MMM yyyy")} - ${format(new Date(pr.periodEnd), "dd MMM yyyy")}</div>
                </div>
                <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span style="color:#666;">Nama:</span><span style="font-weight:bold;">${pr.employee?.name}</span></div>
                <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span style="color:#666;">Posisi:</span><span style="font-weight:bold;">${pr.employee?.position || pr.employee?.role || '-'}</span></div>
                <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span style="color:#666;">Tipe:</span><span style="font-weight:bold;">${pr.employee?.wageType === "PER_SHIFT" ? "Per Shift" : "Per Bulan"}</span></div>
                <hr style="border:none;border-top:1px dashed #ccc;margin:15px 0;">
                <strong>Penerimaan:</strong>
                <div style="display:flex;justify-content:space-between;margin:8px 0;"><span style="color:#666;">Gaji Shift:</span><span style="font-weight:bold;">Rp ${(pr.shiftEarnings || 0).toLocaleString("id-ID")}</span></div>
                ${(pr.mealAllowance || 0) > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span style="color:#666;">Uang Makan:</span><span style="font-weight:bold;">Rp ${(pr.mealAllowance || 0).toLocaleString("id-ID")}</span></div>` : ''}
                ${(pr.transportAllowance || 0) > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span style="color:#666;">Transport:</span><span style="font-weight:bold;">Rp ${(pr.transportAllowance || 0).toLocaleString("id-ID")}</span></div>` : ''}
                ${(pr.revenueBonusAmount || 0) > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span style="color:#666;">Bonus Omset:</span><span style="font-weight:bold;color:green;">Rp ${(pr.revenueBonusAmount || 0).toLocaleString("id-ID")}</span></div>` : ''}
                ${(pr.punctualityBonusAmount || 0) > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span style="color:#666;">Bonus Kerajinan:</span><span style="font-weight:bold;color:green;">Rp ${(pr.punctualityBonusAmount || 0).toLocaleString("id-ID")}</span></div>` : ''}
                <hr style="border:none;border-top:1px dashed #ccc;margin:15px 0;">
                <strong>Potongan:</strong>
                <div style="display:flex;justify-content:space-between;margin:8px 0;"><span style="color:#666;">Denda Telat:</span><span style="font-weight:bold;color:red;">- Rp ${(pr.totalLateDeduction || 0).toLocaleString("id-ID")}</span></div>
                <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span style="color:#666;">Kasbon:</span><span style="font-weight:bold;color:red;">- Rp ${(pr.totalCashAdvanceDeduction || 0).toLocaleString("id-ID")}</span></div>
                <div style="display:flex;justify-content:space-between;margin-top:15px;border-top:2px solid #333;padding-top:10px;font-size:18px;font-weight:bold;">
                    <span>Gaji Bersih:</span><span>Rp ${(pr.netSalary || 0).toLocaleString("id-ID")}</span>
                </div>
                <div style="margin-top:50px;display:flex;justify-content:space-between;text-align:center;">
                    <div><p style="margin-bottom:50px;">Penerima,</p><p style="text-decoration:underline;">${pr.employee?.name}</p></div>
                    <div><p style="margin-bottom:50px;">Mengetahui,</p><p style="text-decoration:underline;">Admin / Manager</p></div>
                </div>
            </div>
        `).join("");

        win.document.write(`<html><head><title>Slip Gaji - ${format(monthDate, "MMMM yyyy", { locale: localeId })}</title><style>body{font-family:sans-serif;color:#333;margin:0;}@media print{div{page-break-inside:avoid;}}</style></head><body>${slips}<script>window.print();</script></body></html>`);
        win.document.close();
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-bbc-primary/10 text-bbc-primary rounded-xl">
                        <Wallet className="w-7 h-7" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Payroll Dashboard</h1>
                        <p className="text-gray-500 text-sm">Live preview gaji · Bayar & cetak slip sekaligus</p>
                    </div>
                </div>

                {/* Month Navigator */}
                <div className="flex items-center gap-2">
                    <button onClick={() => setMonthDate(subMonths(monthDate, 1))} className="p-2 bg-gray-100 hover:bg-gray-200 rounded-lg"><ChevronLeft className="w-4 h-4" /></button>
                    <span className="text-sm font-bold text-gray-700 min-w-[140px] text-center">
                        {format(monthDate, "MMMM yyyy", { locale: localeId })}
                    </span>
                    <button onClick={() => setMonthDate(addMonths(monthDate, 1))} className="p-2 bg-gray-100 hover:bg-gray-200 rounded-lg"><ChevronRight className="w-4 h-4" /></button>
                </div>
            </div>

            {/* Period Info + Select All */}
            <div className="flex justify-between items-center">
                <p className="text-xs text-gray-400">Periode: {periodStart} s/d {periodEnd}</p>
                <div className="flex gap-2">
                    <button onClick={expanded.size === previews.length ? collapseAll : expandAll} className="text-xs text-bbc-primary font-bold hover:underline">
                        {expanded.size === previews.length ? "Tutup Semua Detail" : "Buka Semua Detail"}
                    </button>
                    <span className="text-gray-300">|</span>
                    <button onClick={selectAll} className="text-xs text-bbc-primary font-bold hover:underline">Pilih Semua</button>
                    <span className="text-gray-300">|</span>
                    <button onClick={deselectAll} className="text-xs text-gray-500 font-bold hover:underline">Hapus Pilihan</button>
                </div>
            </div>

            {/* Preview Table */}
            {loading ? (
                <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-200">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-gray-300" />
                    <p className="text-gray-400 mt-3 text-sm">Menghitung gaji semua karyawan...</p>
                </div>
            ) : previews.length === 0 ? (
                <div className="bg-white rounded-xl p-12 text-center text-gray-400 shadow-sm border border-gray-200">Tidak ada karyawan aktif.</div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="w-10 px-3 py-3"></th>
                                    <th className="text-left px-3 py-3 font-semibold text-gray-600">Karyawan</th>
                                    <th className="text-center px-2 py-3 font-semibold text-gray-600">Shift</th>
                                    <th className="text-right px-2 py-3 font-semibold text-gray-600">Gaji</th>
                                    <th className="text-right px-2 py-3 font-semibold text-gray-600">Makan</th>
                                    <th className="text-right px-2 py-3 font-semibold text-gray-600">Transport</th>
                                    <th className="text-right px-2 py-3 font-semibold text-gray-600">Bonus</th>
                                    <th className="text-right px-2 py-3 font-semibold text-gray-600 text-red-500">Telat</th>
                                    <th className="text-right px-2 py-3 font-semibold text-gray-600 text-red-500">Kasbon</th>
                                    <th className="text-right px-3 py-3 font-semibold text-gray-800">Nett</th>
                                    <th className="w-8"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {previews.map(p => {
                                    const isPaid = paidIds.has(p.employeeId);
                                    const isSelected = selected.has(p.employeeId);
                                    const isExpanded = expanded.has(p.employeeId);
                                    const bonus = p.revenueBonusAmount + p.punctualityBonusAmount + p.tunjangan;

                                    return (
                                        <tr key={p.employeeId} className={`transition-colors ${isPaid ? "bg-green-50/50 opacity-60" : isSelected ? "bg-blue-50/30" : "hover:bg-gray-50"}`}>
                                            <td className="px-3 py-3">
                                                {isPaid ? (
                                                    <span className="text-[10px] font-bold text-green-600 bg-green-100 px-1.5 py-0.5 rounded">PAID</span>
                                                ) : (
                                                    <button onClick={() => toggleSelect(p.employeeId)}>
                                                        {isSelected ? <CheckSquare className="w-5 h-5 text-bbc-primary" /> : <Square className="w-5 h-5 text-gray-300" />}
                                                    </button>
                                                )}
                                            </td>
                                            <td className="px-3 py-3">
                                                <p className="font-bold text-gray-900">{p.employeeName}</p>
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${POS_COLORS[p.position] || "bg-gray-100 text-gray-600"}`}>
                                                    {p.position} · {p.wageType === "PER_SHIFT" ? "Per Shift" : "Bulanan"}
                                                </span>
                                            </td>
                                            <td className="text-center px-2 py-3 font-bold text-gray-700">{p.shiftsWorked}</td>
                                            <td className="text-right px-2 py-3 font-mono text-gray-700">{fRpShort(p.shiftEarnings)}</td>
                                            <td className="text-right px-2 py-3 font-mono text-gray-700">{fRpShort(p.mealAllowance)}</td>
                                            <td className="text-right px-2 py-3 font-mono text-gray-700">{fRpShort(p.transportAllowance)}</td>
                                            <td className="text-right px-2 py-3 font-mono text-green-600">{bonus > 0 ? `+${fRpShort(bonus)}` : "—"}</td>
                                            <td className="text-right px-2 py-3 font-mono text-red-500">{p.totalLateDeduction > 0 ? `-${fRpShort(p.totalLateDeduction)}` : "—"}</td>
                                            <td className="text-right px-2 py-3 font-mono text-red-500">{p.totalCashAdvanceDeduction > 0 ? `-${fRpShort(p.totalCashAdvanceDeduction)}` : "—"}</td>
                                            <td className="text-right px-3 py-3 font-bold text-gray-900">{fRp(p.netSalary)}</td>
                                            <td className="px-2 py-3">
                                                <button onClick={() => toggleExpanded(p.employeeId)} className="p-1 text-gray-400 hover:text-gray-600">
                                                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Expanded attendance details as table */}
                    {previews.filter(p => expanded.has(p.employeeId)).map(p => (
                        <div key={`detail-${p.employeeId}`} className="border-t-2 border-bbc-primary/20">
                            <div className="px-6 py-3 bg-gray-50 border-b border-gray-100">
                                <p className="text-xs font-bold text-bbc-primary uppercase">{p.employeeName} — {p.shiftsWorked} shift · {p.lateCount > 0 ? `${p.lateCount} telat` : "Tidak telat"}</p>
                            </div>
                            <table className="w-full text-xs">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="text-left px-6 py-2 font-semibold text-gray-500">No</th>
                                        <th className="text-left px-3 py-2 font-semibold text-gray-500">Tanggal</th>
                                        <th className="text-left px-3 py-2 font-semibold text-gray-500">Hari</th>
                                        <th className="text-left px-3 py-2 font-semibold text-gray-500">Shift</th>
                                        <th className="text-center px-3 py-2 font-semibold text-gray-500">Rate</th>
                                        <th className="text-right px-3 py-2 font-semibold text-gray-500">Gaji Shift</th>
                                        <th className="text-right px-3 py-2 font-semibold text-gray-500">Makan</th>
                                        <th className="text-right px-3 py-2 font-semibold text-gray-500">Telat</th>
                                        <th className="text-right px-6 py-2 font-semibold text-gray-500">Denda</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {p.attendanceDetails.map((att, i) => {
                                        const shiftPay = (p.shiftRate || 0) * att.multiplier;
                                        const mealPay = 25000 * (att.multiplier >= 2 ? 2 : 1);
                                        return (
                                            <tr key={i} className={att.latePenalty > 0 ? "bg-red-50/50" : ""}>
                                                <td className="px-6 py-2 text-gray-400">{i + 1}</td>
                                                <td className="px-3 py-2 font-medium text-gray-700">{format(new Date(att.date), "dd MMM yyyy")}</td>
                                                <td className="px-3 py-2 text-gray-500">{format(new Date(att.date), "EEEE", { locale: localeId })}</td>
                                                <td className="px-3 py-2 font-medium text-gray-700">{att.shiftName}</td>
                                                <td className="px-3 py-2 text-center">
                                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                        att.multiplier > 1 ? "bg-orange-100 text-orange-700" :
                                                        att.multiplier < 1 ? "bg-blue-100 text-blue-700" :
                                                        "bg-gray-100 text-gray-600"
                                                    }`}>{att.multiplier}x</span>
                                                </td>
                                                <td className="px-3 py-2 text-right font-mono text-gray-700">{p.wageType === "PER_SHIFT" ? fRp(shiftPay) : "—"}</td>
                                                <td className="px-3 py-2 text-right font-mono text-gray-700">{fRp(mealPay)}</td>
                                                <td className="px-3 py-2 text-right text-gray-500">{att.lateMinutes > 0 ? `${att.lateMinutes} mnt` : "—"}</td>
                                                <td className="px-6 py-2 text-right font-mono font-bold text-red-500">{att.latePenalty > 0 ? `-${fRp(att.latePenalty)}` : "—"}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ))}
                </div>
            )}

            {/* Bottom Summary Bar */}
            {!loading && selectedPreviews.length > 0 && (
                <div className="sticky bottom-0 bg-white border-t-2 border-bbc-primary rounded-t-2xl shadow-lg p-4 flex items-center justify-between">
                    <div>
                        <p className="text-sm text-gray-500">{selectedPreviews.length} karyawan dipilih</p>
                        <p className="text-xl font-black text-gray-900">{fRp(totalNet)}</p>
                    </div>
                    <button
                        onClick={handleBulkPay}
                        disabled={paying}
                        className="flex items-center gap-2 px-6 py-3 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-bbc-primary/90 active:scale-95 transition-all disabled:opacity-50"
                    >
                        {paying ? <Loader2 className="w-5 h-5 animate-spin" /> : <Printer className="w-5 h-5" />}
                        {paying ? "Memproses..." : "Bayar & Cetak Slip"}
                    </button>
                </div>
            )}
        </div>
    );
}
