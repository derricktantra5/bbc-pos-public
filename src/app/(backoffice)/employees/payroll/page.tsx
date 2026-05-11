"use client";

import { useState, useEffect } from "react";
import { Wallet, ChevronDown, ChevronUp, Printer, CheckSquare, Square, Loader2, ChevronLeft, ChevronRight, Download, FileImage, History, Edit3 } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import { format, startOfMonth, endOfMonth, subMonths, addMonths } from "date-fns";
import { id as localeId } from "date-fns/locale";

type AttendanceDetail = { date: string; shiftName: string; multiplier: number; mealAmount: number; latePenalty: number; lateMinutes: number };

type KasbonPayment = { id: string; paid: number; remaining: number };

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
    kasbonIds: string[];
    kasbonPayments: KasbonPayment[];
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
    const [showHistory, setShowHistory] = useState(false);
    const [historyData, setHistoryData] = useState<any[]>([]);
    const [customKasbonDeductions, setCustomKasbonDeductions] = useState<Record<string, number | undefined>>({});
    const [editingKasbon, setEditingKasbon] = useState<Set<string>>(new Set());

    const periodStart = format(startOfMonth(monthDate), "yyyy-MM-dd");
    const periodEnd = format(new Date() < endOfMonth(monthDate) ? new Date() : endOfMonth(monthDate), "yyyy-MM-dd");

    const fetchPreview = async () => {
        setLoading(true);
        try {
            // Build customKasbonDeductions query param from non-empty values
            const customDeductions: Record<string, number> = {};
            for (const [empId, val] of Object.entries(customKasbonDeductions)) {
                if (val !== undefined && val !== null && !isNaN(val)) {
                    customDeductions[empId] = val;
                }
            }
            const query = new URLSearchParams({ periodStart, periodEnd });
            if (Object.keys(customDeductions).length > 0) {
                query.set("customKasbonDeductions", JSON.stringify(customDeductions));
            }

            const res = await fetch(`/api/payroll/preview?${query.toString()}`);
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
            setHistoryData(payrolls);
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

        // Build customKasbonDeductions from current state for selected employees
        const customDeductions: Record<string, number> = {};
        for (const empId of selectedPreviews.map(p => p.employeeId)) {
            const val = customKasbonDeductions[empId];
            if (val !== undefined && val !== null && !isNaN(val)) {
                customDeductions[empId] = val;
            }
        }

        setPaying(true);
        try {
            const res = await fetch("/api/payroll/bulk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    periodStart,
                    periodEnd,
                    employeeIds: selectedPreviews.map(p => p.employeeId),
                    customKasbonDeductions: Object.keys(customDeductions).length > 0 ? customDeductions : undefined,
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

    const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

    const buildSlipHtml = (pr: any) => {
        const rows = [
            { label: "Gaji Shift", value: pr.shiftEarnings || 0, show: true },
            { label: "Uang Makan", value: pr.mealAllowance || 0, show: (pr.mealAllowance || 0) > 0 },
            { label: "Transport", value: pr.transportAllowance || 0, show: (pr.transportAllowance || 0) > 0 },
            { label: "Bonus Omset", value: pr.revenueBonusAmount || 0, show: (pr.revenueBonusAmount || 0) > 0, green: true },
            { label: "Bonus Kerajinan", value: pr.punctualityBonusAmount || 0, show: (pr.punctualityBonusAmount || 0) > 0, green: true },
        ].filter(r => r.show);
        const deductions = [
            { label: "Denda Telat", value: pr.totalLateDeduction || 0, show: true },
            { label: "Kasbon", value: pr.totalCashAdvanceDeduction || 0, show: true },
        ];
        const earningRows = rows.map(r => `<tr><td style="padding:3px 0;color:#555;font-size:11px;">${r.label}</td><td style="padding:3px 0;text-align:right;font-weight:600;font-size:11px;${r.green ? 'color:#16a34a;' : ''}">${rp(r.value)}</td></tr>`).join("");
        const deductRows = deductions.map(r => `<tr><td style="padding:3px 0;color:#555;font-size:11px;">${r.label}</td><td style="padding:3px 0;text-align:right;font-weight:600;color:#dc2626;font-size:11px;">- ${rp(r.value)}</td></tr>`).join("");

        return `<div style="width:320px;background:#fff;border-radius:12px;overflow:hidden;font-family:-apple-system,sans-serif;border:1px solid #e5e7eb;">
            <div style="background:#142751;color:#fff;padding:14px 16px;text-align:center;">
                <div style="font-size:14px;font-weight:800;letter-spacing:1px;">BIG BREW COFFEE</div>
                <div style="font-size:9px;opacity:0.7;margin-top:2px;">SLIP GAJI · ${format(new Date(pr.periodStart), "dd MMM")} - ${format(new Date(pr.periodEnd), "dd MMM yyyy")}</div>
            </div>
            <div style="padding:12px 16px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                    <div>
                        <div style="font-weight:700;font-size:14px;color:#111;">${pr.employee?.name}</div>
                        <div style="font-size:10px;color:#888;">${pr.employee?.position || '-'} · ${pr.employee?.wageType === "PER_SHIFT" ? "Per Shift" : "Bulanan"}</div>
                    </div>
                    <div style="background:#f0fdf4;color:#16a34a;font-size:9px;font-weight:700;padding:4px 8px;border-radius:20px;">PAID</div>
                </div>
                <div style="background:#f9fafb;border-radius:8px;padding:10px 12px;margin-bottom:8px;">
                    <div style="font-size:9px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Penerimaan</div>
                    <table style="width:100%;border-collapse:collapse;">${earningRows}</table>
                </div>
                <div style="background:#fef2f2;border-radius:8px;padding:10px 12px;margin-bottom:10px;">
                    <div style="font-size:9px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Potongan</div>
                    <table style="width:100%;border-collapse:collapse;">${deductRows}</table>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;border-top:2px solid #142751;padding-top:10px;">
                    <span style="font-size:12px;font-weight:700;color:#142751;">GAJI BERSIH</span>
                    <span style="font-size:16px;font-weight:900;color:#142751;">${rp(pr.netSalary || 0)}</span>
                </div>
            </div>
        </div>`;
    };

    const buildSummaryHtml = () => {
        const data = previews.filter(p => selected.has(p.employeeId) || paidIds.has(p.employeeId));
        const total = data.reduce((s, p) => s + p.netSalary, 0);
        const rows = data.map((p, i) => `<tr style="border-bottom:1px solid #f3f4f6;">
            <td style="padding:6px 8px;font-size:11px;color:#888;">${i + 1}</td>
            <td style="padding:6px 8px;font-size:11px;font-weight:600;">${p.employeeName}</td>
            <td style="padding:6px 8px;font-size:10px;color:#888;text-align:center;">${p.position}</td>
            <td style="padding:6px 8px;font-size:10px;text-align:center;">${p.shiftsWorked}</td>
            <td style="padding:6px 8px;font-size:11px;text-align:right;">${rp(p.totalEarnings)}</td>
            <td style="padding:6px 8px;font-size:11px;text-align:right;color:#dc2626;">${rp(p.totalLateDeduction + p.totalCashAdvanceDeduction)}</td>
            <td style="padding:6px 8px;font-size:12px;font-weight:700;text-align:right;">${rp(p.netSalary)}</td>
        </tr>`).join("");

        return `<div style="width:500px;background:#fff;border-radius:12px;overflow:hidden;font-family:-apple-system,sans-serif;border:1px solid #e5e7eb;">
            <div style="background:#142751;color:#fff;padding:14px 16px;text-align:center;">
                <div style="font-size:14px;font-weight:800;letter-spacing:1px;">BIG BREW COFFEE</div>
                <div style="font-size:10px;opacity:0.7;margin-top:2px;">RINGKASAN GAJI · ${periodStart} s/d ${periodEnd}</div>
            </div>
            <div style="padding:12px;">
                <table style="width:100%;border-collapse:collapse;">
                    <thead><tr style="background:#f9fafb;">
                        <th style="padding:6px 8px;font-size:9px;text-align:left;color:#888;">#</th>
                        <th style="padding:6px 8px;font-size:9px;text-align:left;color:#888;">NAMA</th>
                        <th style="padding:6px 8px;font-size:9px;text-align:center;color:#888;">POSISI</th>
                        <th style="padding:6px 8px;font-size:9px;text-align:center;color:#888;">SHIFT</th>
                        <th style="padding:6px 8px;font-size:9px;text-align:right;color:#888;">TOTAL</th>
                        <th style="padding:6px 8px;font-size:9px;text-align:right;color:#888;">POT.</th>
                        <th style="padding:6px 8px;font-size:9px;text-align:right;color:#888;">NETT</th>
                    </tr></thead>
                    <tbody>${rows}</tbody>
                    <tfoot><tr style="border-top:2px solid #142751;">
                        <td colspan="6" style="padding:8px;font-size:12px;font-weight:700;color:#142751;">TOTAL BAYAR</td>
                        <td style="padding:8px;font-size:14px;font-weight:900;text-align:right;color:#142751;">${rp(total)}</td>
                    </tr></tfoot>
                </table>
            </div>
        </div>`;
    };

    const downloadAsImages = async (payrolls: any[]) => {
        const html2canvas = (await import("html2canvas-pro")).default;
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();

        showAlert("Generating images...", { type: "success" });

        // Generate individual slips
        for (const pr of payrolls) {
            const container = document.createElement("div");
            container.style.position = "absolute";
            container.style.left = "-9999px";
            container.innerHTML = buildSlipHtml(pr);
            document.body.appendChild(container);

            const canvas = await html2canvas(container.firstElementChild as HTMLElement, { scale: 2, backgroundColor: "#ffffff" });
            const blob = await new Promise<Blob>((resolve) => canvas.toBlob(b => resolve(b!), "image/png"));
            zip.file(`slip-${pr.employee?.name?.replace(/\s/g, "_")}.png`, blob);

            document.body.removeChild(container);
        }

        // Generate summary
        const sumContainer = document.createElement("div");
        sumContainer.style.position = "absolute";
        sumContainer.style.left = "-9999px";
        sumContainer.innerHTML = buildSummaryHtml();
        document.body.appendChild(sumContainer);

        const sumCanvas = await html2canvas(sumContainer.firstElementChild as HTMLElement, { scale: 2, backgroundColor: "#ffffff" });
        const sumBlob = await new Promise<Blob>((resolve) => sumCanvas.toBlob(b => resolve(b!), "image/png"));
        zip.file("ringkasan-gaji.png", sumBlob);
        document.body.removeChild(sumContainer);

        // Download zip
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `slip-gaji-${format(monthDate, "yyyy-MM")}.zip`;
        a.click();
        URL.revokeObjectURL(url);

        showAlert("Slip gaji berhasil di-download sebagai ZIP!", { type: "success" });
    };

    const exportSummaryImage = async () => {
        const html2canvas = (await import("html2canvas-pro")).default;

        const container = document.createElement("div");
        container.style.position = "absolute";
        container.style.left = "-9999px";
        container.innerHTML = buildSummaryHtml();
        document.body.appendChild(container);

        const canvas = await html2canvas(container.firstElementChild as HTMLElement, { scale: 2, backgroundColor: "#ffffff" });
        document.body.removeChild(container);

        const url = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = url;
        a.download = `ringkasan-gaji-${format(monthDate, "yyyy-MM")}.png`;
        a.click();

        showAlert("Ringkasan gaji di-download sebagai foto!", { type: "success" });
    };

    const printBulkSlips = (payrolls: any[]) => {
        downloadAsImages(payrolls);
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
                                                {/* Kasbon mini summary */}
                                                {p.unpaidKasbonBalance > 0 && (
                                                    <div className="mt-1.5 flex items-center gap-1.5">
                                                        <span className="text-[10px] text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded font-medium">
                                                            Hutang: {fRp(p.unpaidKasbonBalance)}
                                                        </span>
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); setEditingKasbon(prev => { const n = new Set(prev); if (n.has(p.employeeId)) n.delete(p.employeeId); else n.add(p.employeeId); return n; }); }}
                                                            className="text-[10px] text-bbc-primary hover:underline flex items-center gap-0.5"
                                                        >
                                                            <Edit3 className="w-3 h-3" /> {editingKasbon.has(p.employeeId) ? "tutup" : "edit"}
                                                        </button>
                                                    </div>
                                                )}
                                                {/* Editable kasbon deduction */}
                                                {editingKasbon.has(p.employeeId) && p.unpaidKasbonBalance > 0 && (
                                                    <div className="mt-1.5 flex items-center gap-2">
                                                        <label className="text-[10px] text-gray-500">Bayar bulan ini:</label>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={p.unpaidKasbonBalance}
                                                            value={customKasbonDeductions[p.employeeId] ?? Math.min(p.totalCashAdvanceDeduction, p.unpaidKasbonBalance)}
                                                            onChange={(e) => {
                                                                const val = parseFloat(e.target.value);
                                                                setCustomKasbonDeductions(prev => ({ ...prev, [p.employeeId]: isNaN(val) ? undefined : Math.min(val, p.unpaidKasbonBalance) }));
                                                            }}
                                                            onBlur={() => {
                                                                // Re-fetch preview with new custom deduction
                                                                fetchPreview();
                                                            }}
                                                            className="w-24 text-[11px] px-2 py-1 border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-bbc-primary"
                                                        />
                                                        <span className="text-[10px] text-gray-400">max {fRp(p.unpaidKasbonBalance)}</span>
                                                    </div>
                                                )}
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

                    {/* Expanded attendance details — cards on mobile, table on desktop */}
                    {previews.filter(p => expanded.has(p.employeeId)).map(p => (
                        <div key={`detail-${p.employeeId}`} className="border-t-2 border-bbc-primary/20">
                            <div className="px-4 sm:px-6 py-3 bg-gray-50 border-b border-gray-100">
                                <p className="text-xs font-bold text-bbc-primary uppercase">{p.employeeName} — {p.shiftsWorked} shift · {p.lateCount > 0 ? `${p.lateCount} telat` : "Tidak telat"}</p>
                            </div>

                            {/* Desktop table */}
                            <div className="hidden sm:block overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="text-left px-4 py-2 font-semibold text-gray-500">No</th>
                                        <th className="text-left px-2 py-2 font-semibold text-gray-500">Tanggal</th>
                                        <th className="text-left px-2 py-2 font-semibold text-gray-500">Shift</th>
                                        <th className="text-center px-2 py-2 font-semibold text-gray-500">Rate</th>
                                        <th className="text-right px-2 py-2 font-semibold text-gray-500">Gaji</th>
                                        <th className="text-right px-2 py-2 font-semibold text-gray-500">Makan</th>
                                        <th className="text-right px-2 py-2 font-semibold text-gray-500">Telat</th>
                                        <th className="text-right px-4 py-2 font-semibold text-gray-500">Denda</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {p.attendanceDetails.map((att, i) => {
                                        const shiftPay = (p.shiftRate || 0) * att.multiplier;
                                        const mealPay = att.mealAmount || 0;
                                        return (
                                            <tr key={i} className={att.latePenalty > 0 ? "bg-red-50/50" : ""}>
                                                <td className="px-4 py-2 text-gray-400">{i + 1}</td>
                                                <td className="px-2 py-2 font-medium text-gray-700">{format(new Date(att.date), "dd MMM")}</td>
                                                <td className="px-2 py-2 font-medium text-gray-700">{att.shiftName}</td>
                                                <td className="px-2 py-2 text-center">
                                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                        att.multiplier > 1 ? "bg-orange-100 text-orange-700" :
                                                        att.multiplier < 1 ? "bg-blue-100 text-blue-700" :
                                                        "bg-gray-100 text-gray-600"
                                                    }`}>{att.multiplier}x</span>
                                                </td>
                                                <td className="px-2 py-2 text-right font-mono text-gray-700">{p.wageType === "PER_SHIFT" ? fRp(shiftPay) : "—"}</td>
                                                <td className="px-2 py-2 text-right font-mono text-gray-700">{fRp(mealPay)}</td>
                                                <td className="px-2 py-2 text-right text-gray-500">{att.lateMinutes > 0 ? `${att.lateMinutes} mnt` : "—"}</td>
                                                <td className="px-4 py-2 text-right font-mono font-bold text-red-500">{att.latePenalty > 0 ? `-${fRp(att.latePenalty)}` : "—"}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            </div>

                            {/* Mobile cards */}
                            <div className="sm:hidden divide-y divide-gray-100">
                                {p.attendanceDetails.map((att, i) => {
                                    const shiftPay = (p.shiftRate || 0) * att.multiplier;
                                    const mealPay = att.mealAmount || 0;
                                    return (
                                        <div key={i} className={`px-4 py-2.5 text-xs ${att.latePenalty > 0 ? "bg-red-50/50" : ""}`}>
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-gray-400 font-mono w-5">{i + 1}</span>
                                                    <span className="font-medium text-gray-700">{format(new Date(att.date), "dd MMM")}</span>
                                                    <span className="font-medium text-gray-800">{att.shiftName}</span>
                                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                        att.multiplier > 1 ? "bg-orange-100 text-orange-700" :
                                                        att.multiplier < 1 ? "bg-blue-100 text-blue-700" :
                                                        "bg-gray-100 text-gray-600"
                                                    }`}>{att.multiplier}x</span>
                                                </div>
                                                {att.latePenalty > 0 && (
                                                    <span className="font-mono font-bold text-red-500">-{fRp(att.latePenalty)}</span>
                                                )}
                                            </div>
                                            <div className="flex gap-4 mt-1 text-[11px] text-gray-500">
                                                {p.wageType === "PER_SHIFT" && <span>Gaji: {fRp(shiftPay)}</span>}
                                                <span>Makan: {fRp(mealPay)}</span>
                                                {att.lateMinutes > 0 && <span>Telat: {att.lateMinutes} mnt</span>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Bottom Summary Bar */}
            {!loading && previews.length > 0 && (
                <div className="sticky bottom-0 bg-white border-t-2 border-bbc-primary rounded-t-2xl shadow-lg p-4 flex items-center justify-between gap-3">
                    <div>
                        <p className="text-sm text-gray-500">{selectedPreviews.length} karyawan dipilih</p>
                        <p className="text-xl font-black text-gray-900">{fRp(totalNet)}</p>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={exportSummaryImage}
                            className="flex items-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold text-sm hover:bg-gray-200 active:scale-95 transition-all"
                        >
                            <FileImage className="w-4 h-4" /> Ringkasan
                        </button>
                        {selectedPreviews.length > 0 && (
                            <button
                                onClick={handleBulkPay}
                                disabled={paying}
                                className="flex items-center gap-2 px-5 py-3 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-bbc-primary/90 active:scale-95 transition-all disabled:opacity-50"
                            >
                                {paying ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
                                {paying ? "Memproses..." : "Bayar & Download Slip"}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Payroll History */}
            {(() => {
                // Group history by period
                const byPeriod: Record<string, { periodStart: string; periodEnd: string; date: string; items: any[]; total: number }> = {};
                for (const h of historyData) {
                    const key = `${format(new Date(h.periodStart), "yyyy-MM-dd")}_${format(new Date(h.periodEnd), "yyyy-MM-dd")}`;
                    if (!byPeriod[key]) {
                        byPeriod[key] = {
                            periodStart: h.periodStart,
                            periodEnd: h.periodEnd,
                            date: h.date,
                            items: [],
                            total: 0,
                        };
                    }
                    byPeriod[key].items.push(h);
                    byPeriod[key].total += h.netSalary;
                }
                const periods = Object.values(byPeriod).sort((a, b) => new Date(b.periodStart).getTime() - new Date(a.periodStart).getTime());

                return (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                        <button onClick={() => setShowHistory(v => !v)}
                            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-100 text-purple-600 rounded-lg">
                                    <History className="w-5 h-5" />
                                </div>
                                <div className="text-left">
                                    <h2 className="text-base font-bold text-gray-900">Riwayat Pembayaran Gaji</h2>
                                    <p className="text-xs text-gray-500">{periods.length} periode · {historyData.length} slip</p>
                                </div>
                            </div>
                            {showHistory ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                        </button>

                        {showHistory && (
                            <div className="border-t border-gray-100">
                                {periods.length === 0 ? (
                                    <div className="p-8 text-center text-gray-400 text-sm">Belum ada riwayat pembayaran.</div>
                                ) : (
                                    <div className="divide-y divide-gray-100">
                                        {periods.map(period => (
                                            <div key={`${period.periodStart}_${period.periodEnd}`} className="p-4">
                                                <div className="flex items-center justify-between mb-3">
                                                    <div>
                                                        <p className="font-bold text-gray-900">
                                                            {format(new Date(period.periodStart), "dd MMM")} — {format(new Date(period.periodEnd), "dd MMM yyyy")}
                                                        </p>
                                                        <p className="text-xs text-gray-500">
                                                            Dibayar {format(new Date(period.date), "dd MMM yyyy")} · {period.items.length} karyawan
                                                        </p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-lg font-black text-bbc-primary">{fRp(period.total)}</p>
                                                    </div>
                                                </div>
                                                <div className="bg-gray-50 rounded-lg overflow-hidden">
                                                    <table className="w-full text-sm">
                                                        <thead>
                                                            <tr className="text-xs text-gray-500">
                                                                <th className="text-left px-3 py-2">Nama</th>
                                                                <th className="text-right px-3 py-2">Gaji Shift</th>
                                                                <th className="text-right px-3 py-2">Makan</th>
                                                                <th className="text-right px-3 py-2 text-red-500">Potongan</th>
                                                                <th className="text-right px-3 py-2 font-bold">Nett</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-gray-100">
                                                            {period.items.map((item: any) => (
                                                                <tr key={item.id} className="hover:bg-white/50">
                                                                    <td className="px-3 py-2 font-medium text-gray-900">{item.employee?.name || "—"}</td>
                                                                    <td className="px-3 py-2 text-right font-mono text-gray-700">{fRpShort(item.shiftEarnings || item.baseSalary || 0)}</td>
                                                                    <td className="px-3 py-2 text-right font-mono text-gray-700">{fRpShort(item.mealAllowance || 0)}</td>
                                                                    <td className="px-3 py-2 text-right font-mono text-red-500">
                                                                        {(item.totalLateDeduction + item.totalCashAdvanceDeduction) > 0
                                                                            ? `-${fRpShort(item.totalLateDeduction + item.totalCashAdvanceDeduction)}`
                                                                            : "—"}
                                                                    </td>
                                                                    <td className="px-3 py-2 text-right font-bold text-gray-900">{fRp(item.netSalary)}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            })()}
        </div>
    );
}
