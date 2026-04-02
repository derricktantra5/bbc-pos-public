"use client";

import React, { useEffect, useState, useMemo } from "react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Plus, Printer, FileText, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import DateRangePicker from "@/components/ui/DateRangePicker";

export default function PayrollPage() {
    const [payrolls, setPayrolls] = useState<any[]>([]);
    const [employees, setEmployees] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");

    // Month navigator
    const today = new Date();
    const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-indexed
    const [viewYear, setViewYear] = useState(today.getFullYear());

    const firstDayOfView = new Date(viewYear, viewMonth, 1);
    const lastDayOfView = new Date(viewYear, viewMonth + 1, 0);

    // Form state
    const [isOpen, setIsOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const { showAlert } = useAlert();

    const [form, setForm] = useState({
        employeeId: "",
        periodStart: format(firstDayOfView, "yyyy-MM-dd"),
        periodEnd: format(lastDayOfView, "yyyy-MM-dd"),
        customKasbonDeduction: "" as string | number,
    });

    // Selected employee preview info
    const selectedEmployee = useMemo(
        () => employees.find(e => e.id === form.employeeId),
        [employees, form.employeeId]
    );

    const fetchData = async () => {
        setLoading(true);
        try {
            const [prRes, empRes] = await Promise.all([
                fetch("/api/payroll").then(r => r.json()),
                fetch("/api/employees").then(r => r.json())
            ]);
            setPayrolls(Array.isArray(prRes) ? prRes : []);
            setEmployees(Array.isArray(empRes) ? empRes : []);
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    useEffect(() => { fetchData(); }, []);

    // Sync form period when view month changes
    useEffect(() => {
        const fd = new Date(viewYear, viewMonth, 1);
        const ld = new Date(viewYear, viewMonth + 1, 0);
        setForm(prev => ({
            ...prev,
            periodStart: format(fd, "yyyy-MM-dd"),
            periodEnd: format(ld, "yyyy-MM-dd"),
        }));
    }, [viewMonth, viewYear]);

    const filteredData = useMemo(() => {
        return payrolls.filter(pr => {
            const ps = new Date(pr.periodStart);
            const matchesMonth = ps.getMonth() === viewMonth && ps.getFullYear() === viewYear;
            const matchesSearch = !searchQuery || [
                pr.employee?.name,
                format(new Date(pr.periodStart), "MMM yyyy", { locale: localeId }),
            ].some(v => v?.toLowerCase().includes(searchQuery.toLowerCase()));
            return matchesMonth && matchesSearch;
        });
    }, [payrolls, viewMonth, viewYear, searchQuery]);

    const monthlyNetTotal = filteredData.reduce((s, pr) => s + (pr.netSalary || 0), 0);

    const prevMonth = () => {
        if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
        else setViewMonth(m => m - 1);
    };
    const nextMonth = () => {
        if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
        else setViewMonth(m => m + 1);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            const payload: Record<string, unknown> = {
                employeeId: form.employeeId,
                periodStart: form.periodStart,
                periodEnd: form.periodEnd,
            };
            if (form.customKasbonDeduction !== "") {
                payload.customKasbonDeduction = Number(form.customKasbonDeduction);
            }
            const res = await fetch("/api/payroll", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                setIsOpen(false);
                setForm(prev => ({ ...prev, employeeId: "", customKasbonDeduction: "" }));
                fetchData();
            } else {
                const err = await res.json();
                showAlert(`Gagal: ${err.error}`, { type: "error", title: "Payroll Error" });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSaving(false);
        }
    };

    const handlePrint = (pr: any) => {
        const win = window.open("", "_blank");
        if (!win) return;

        const html = `
            <html>
            <head>
                <title>Slip Gaji - ${pr.employee?.name}</title>
                <style>
                    body { font-family: sans-serif; padding: 40px; color: #333; }
                    .header { text-align: center; margin-bottom: 40px; border-bottom: 2px solid #eee; padding-bottom: 20px; }
                    .title { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
                    .subtitle { color: #666; font-size: 14px; }
                    .row { display: flex; justify-content: space-between; margin-bottom: 12px; }
                    .label { color: #666; }
                    .val { font-weight: bold; }
                    .divider { border-top: 1px dashed #ccc; margin: 20px 0; }
                    .total { font-size: 18px; font-weight: bold; color: #000; display: flex; justify-content: space-between; margin-top: 20px; border-top: 2px solid #333; padding-top: 10px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="title">BBC Cafe - Slip Gaji</div>
                    <div class="subtitle">Periode: ${format(new Date(pr.periodStart), "dd MMM yyyy")} - ${format(new Date(pr.periodEnd), "dd MMM yyyy")}</div>
                </div>
                <div class="row"><span class="label">Nama Karyawan:</span> <span class="val">${pr.employee?.name}</span></div>
                <div class="row"><span class="label">Posisi/Jabatan:</span> <span class="val">${pr.employee?.position || pr.employee?.role || '-'}</span></div>
                <div class="row"><span class="label">Tipe Gaji:</span> <span class="val">${pr.employee?.wageType === "PER_SHIFT" ? "Per Shift" : "Per Bulan"}</span></div>
                <div class="divider"></div>
                <strong>Penerimaan:</strong>
                <div class="row" style="margin-top:10px;"><span class="label">Gaji Shift:</span> <span class="val">Rp ${(pr.shiftEarnings || pr.baseSalary || 0).toLocaleString("id-ID")}</span></div>
                ${(pr.mealAllowance || 0) > 0 ? `<div class="row"><span class="label">Uang Makan:</span> <span class="val">Rp ${(pr.mealAllowance || 0).toLocaleString("id-ID")}</span></div>` : ''}
                ${(pr.transportAllowance || 0) > 0 ? `<div class="row"><span class="label">Tunjangan Transport:</span> <span class="val">Rp ${(pr.transportAllowance || 0).toLocaleString("id-ID")}</span></div>` : ''}
                ${(pr.revenueBonusAmount || 0) > 0 ? `<div class="row"><span class="label">Bonus Omset:</span> <span class="val" style="color:green">Rp ${(pr.revenueBonusAmount || 0).toLocaleString("id-ID")}</span></div>` : ''}
                ${(pr.punctualityBonusAmount || 0) > 0 ? `<div class="row"><span class="label">Bonus Kerajinan:</span> <span class="val" style="color:green">Rp ${(pr.punctualityBonusAmount || 0).toLocaleString("id-ID")}</span></div>` : ''}
                <div class="divider"></div>
                <strong>Potongan:</strong>
                <div class="row" style="margin-top:10px;"><span class="label">Denda Keterlambatan:</span> <span class="val" style="color:red">- Rp ${(pr.totalLateDeduction || 0).toLocaleString("id-ID")}</span></div>
                <div class="row"><span class="label">Potongan Kasbon:</span> <span class="val" style="color:red">- Rp ${(pr.totalCashAdvanceDeduction || 0).toLocaleString("id-ID")}</span></div>
                <div class="total">
                    <span>Gaji Bersih (Net):</span>
                    <span>Rp ${(pr.netSalary || 0).toLocaleString("id-ID")}</span>
                </div>
                <div style="margin-top: 60px; display: flex; justify-content: space-between; text-align: center;">
                    <div><p style="margin-bottom: 60px;">Penerima,</p><p style="text-decoration: underline;">${pr.employee?.name}</p></div>
                    <div><p style="margin-bottom: 60px;">Mengetahui,</p><p style="text-decoration: underline;">Admin / Manager</p></div>
                </div>
            </body>
            <script>window.print();</script>
            </html>
        `;
        win.document.write(html);
        win.document.close();
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-bbc-primary/10 text-bbc-primary rounded-xl">
                        <FileText className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Payroll Generator</h1>
                        <p className="text-gray-600 mt-1">Hitung & cetak slip gaji otomatis</p>
                    </div>
                </div>
                <button onClick={() => setIsOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-bbc-primary/90 active:scale-95 transition-all">
                    <Plus className="w-5 h-5" /> Generate Gaji
                </button>
            </div>

            {/* Month Navigator */}
            <div className="flex items-center justify-between bg-white px-6 py-4 rounded-xl border border-gray-200 shadow-sm">
                <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                </button>
                <div className="text-center">
                    <p className="text-xl font-bold text-gray-800">
                        {format(new Date(viewYear, viewMonth, 1), "MMMM yyyy", { locale: localeId })}
                    </p>
                    <p className="text-sm text-gray-500">
                        {filteredData.length} slip · Total Bersih: Rp {monthlyNetTotal.toLocaleString("id-ID")}
                    </p>
                </div>
                <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                </button>
            </div>

            {/* Search */}
            <div className="relative w-full max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                    type="text"
                    placeholder="Cari karyawan..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/20 focus:border-bbc-primary bg-white"
                />
            </div>

            {/* Table */}
            <div className="bg-white ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-500">Memuat data...</div>
                ) : filteredData.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <FileText className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">Tidak ada data untuk bulan ini</p>
                        <p className="text-sm mt-1">Generate gaji untuk {format(new Date(viewYear, viewMonth, 1), "MMMM yyyy", { locale: localeId })}</p>
                    </div>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <th className="px-4 py-4 whitespace-nowrap">Tanggal</th>
                                <th className="px-4 py-4">Karyawan</th>
                                <th className="px-4 py-4 text-right whitespace-nowrap">Gaji Shift</th>
                                <th className="px-4 py-4 text-right whitespace-nowrap">Makan</th>
                                <th className="px-4 py-4 text-right whitespace-nowrap">Transport</th>
                                <th className="px-4 py-4 text-right whitespace-nowrap">Bonus Omset</th>
                                <th className="px-4 py-4 text-right whitespace-nowrap">Bonus Kerajinan</th>
                                <th className="px-4 py-4 text-right text-red-600 whitespace-nowrap">Pot. Telat</th>
                                <th className="px-4 py-4 text-right text-orange-600 whitespace-nowrap">Kasbon</th>
                                <th className="px-4 py-4 text-right text-bbc-primary whitespace-nowrap">Nett</th>
                                <th className="px-4 py-4 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {filteredData.map((pr) => (
                                <tr key={pr.id} className="hover:bg-gray-50 transition-colors group">
                                    <td className="px-4 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                                        {format(new Date(pr.date || pr.createdAt), "dd MMM yyyy")}
                                        <div className="text-xs text-gray-400 font-normal">{pr.employee?.name}</div>
                                    </td>
                                    <td className="px-4 py-4">
                                        <span className={`text-xs font-bold px-2 py-1 rounded-full ${pr.employee?.wageType === "PER_SHIFT" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}>
                                            {pr.employee?.wageType === "PER_SHIFT" ? "Per Shift" : "Per Bulan"}
                                        </span>
                                    </td>
                                    <td className="px-4 py-4 text-right text-sm font-semibold text-gray-700 whitespace-nowrap">
                                        Rp {(pr.shiftEarnings || 0).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-4 py-4 text-right text-sm text-gray-600 whitespace-nowrap">
                                        Rp {(pr.mealAllowance || 0).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-4 py-4 text-right text-sm text-gray-600 whitespace-nowrap">
                                        Rp {(pr.transportAllowance || 0).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-4 py-4 text-right text-sm text-green-700 whitespace-nowrap">
                                        Rp {(pr.revenueBonusAmount || 0).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-4 py-4 text-right text-sm text-green-700 whitespace-nowrap">
                                        Rp {(pr.punctualityBonusAmount || 0).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-4 py-4 text-right text-sm font-semibold text-red-500 whitespace-nowrap">
                                        - Rp {(pr.totalLateDeduction || 0).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-4 py-4 text-right text-sm text-orange-600 whitespace-nowrap">
                                        - Rp {(pr.totalCashAdvanceDeduction || 0).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-4 py-4 text-right font-bold text-bbc-primary whitespace-nowrap">
                                        Rp {(pr.netSalary || 0).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-4 py-4">
                                        <div className="flex items-center justify-center gap-2">
                                            <button onClick={() => handlePrint(pr)} title="Cetak Slip" className="flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors">
                                                <Printer className="w-4 h-4" /> Slip
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Generate Modal */}
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h2 className="text-xl font-bold text-bbc-primary">Generate Gaji Baru</h2>
                            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-gray-600">✕</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="bg-bbc-primary/10 text-blue-800 p-3 rounded-xl text-sm">
                                Otomatis: hitung shift/bulan, denda telat, & lunasi kasbon tertunggak.
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Karyawan</label>
                                <select
                                    required
                                    className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-bbc-primary focus:outline-none bg-gray-50"
                                    value={form.employeeId}
                                    onChange={e => setForm({ ...form, employeeId: e.target.value, customKasbonDeduction: "" })}
                                >
                                    <option value="">Pilih Karyawan...</option>
                                    {employees.map(emp => (
                                        <option key={emp.id} value={emp.id}>
                                            {emp.name} ({emp.wageType === "PER_SHIFT" ? `Per Shift` : "Per Bulan"})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {selectedEmployee && (
                                <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 text-sm space-y-1">
                                    {selectedEmployee.wageType === "PER_SHIFT" ? (
                                        <div className="flex justify-between"><span className="text-gray-500">Rate per Shift</span><span className="font-bold">Rp {(selectedEmployee.shiftRate || 0).toLocaleString("id-ID")}</span></div>
                                    ) : (
                                        <div className="flex justify-between"><span className="text-gray-500">Gaji Pokok</span><span className="font-bold">Rp {(selectedEmployee.baseSalary || 0).toLocaleString("id-ID")}</span></div>
                                    )}
                                    {(selectedEmployee.tunjangan || 0) > 0 && (
                                        <div className="flex justify-between"><span className="text-gray-500">Tunjangan</span><span className="font-bold">Rp {(selectedEmployee.tunjangan || 0).toLocaleString("id-ID")}</span></div>
                                    )}
                                    <div className="flex justify-between text-orange-600 border-t border-gray-200 pt-1">
                                        <span>Kasbon Belum Lunas</span>
                                        <span className="font-bold">Rp {(selectedEmployee.kasbonBal || 0).toLocaleString("id-ID")}</span>
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Periode Payroll</label>
                                <DateRangePicker
                                    value={{
                                        from: form.periodStart ? new Date(form.periodStart) : undefined,
                                        to: form.periodEnd ? new Date(form.periodEnd) : undefined,
                                    }}
                                    onChange={(range) => {
                                        setForm({
                                            ...form,
                                            periodStart: range.from ? format(range.from, "yyyy-MM-dd") : "",
                                            periodEnd: range.to ? format(range.to, "yyyy-MM-dd") : "",
                                        });
                                    }}
                                    align="left"
                                    className="w-full block"
                                />
                            </div>

                            {selectedEmployee && (selectedEmployee.kasbonBal || 0) > 0 && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Potongan Kasbon Bulan Ini (Rp)
                                        <span className="text-gray-400 font-normal ml-1">— kosongkan untuk potong semua (Rp {(selectedEmployee.kasbonBal || 0).toLocaleString("id-ID")})</span>
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        max={selectedEmployee.kasbonBal || 0}
                                        value={form.customKasbonDeduction}
                                        onChange={e => setForm({ ...form, customKasbonDeduction: e.target.value })}
                                        placeholder={`Maks Rp ${(selectedEmployee.kasbonBal || 0).toLocaleString("id-ID")}`}
                                        className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-bbc-primary focus:outline-none bg-gray-50 font-mono"
                                    />
                                </div>
                            )}

                            <div className="flex gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setIsOpen(false)} className="flex-1 py-3 px-4 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-white/60 transition-colors">
                                    Batal
                                </button>
                                <button type="submit" disabled={isSaving} className="flex-1 py-3 px-4 bg-bbc-primary text-white rounded-xl font-bold hover:bg-opacity-90 disabled:opacity-50 transition-colors shadow-lg shadow-bbc-primary/30">
                                    {isSaving ? "Memproses..." : "Generate Gaji"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
