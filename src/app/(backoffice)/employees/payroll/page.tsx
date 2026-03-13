"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { format } from "date-fns";
import { Plus, Printer, FileText , Search, Download } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function PayrollPage() {
    const [payrolls, setPayrolls] = useState<any[]>([]);
    const [employees, setEmployees] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    const filteredData = payrolls.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );


    // Form state
    const [isOpen, setIsOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const { showAlert } = useAlert();

    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    const [form, setForm] = useState({
        employeeId: "",
        periodStart: firstDay.toISOString().substring(0, 10),
        periodEnd: lastDay.toISOString().substring(0, 10),
    });

    const fetchData = async () => {
        setLoading(true);
        try {
            const [prRes, empRes] = await Promise.all([
                fetch("/api/payroll").then(r => r.json()),
                fetch("/api/employees").then(r => r.json())
            ]);
            setPayrolls(prRes);
            setEmployees(empRes);
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    useEffect(() => { fetchData(); }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            const res = await fetch("/api/payroll", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form)
            });

            if (res.ok) {
                setIsOpen(false);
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
        // Implement simple browser print for this page by opening a new window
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
                <div class="row"><span class="label">Posisi/Jabatan:</span> <span class="val">${pr.employee?.role || '-'}</span></div>
                
                <div class="divider"></div>
                
                <strong>Penerimaan:</strong>
                <div class="row" style="margin-top:10px;"><span class="label">Gaji Pokok:</span> <span class="val">Rp ${pr.baseSalary.toLocaleString("id-ID")}</span></div>
                
                <div class="divider"></div>
                
                <strong>Potongan:</strong>
                <div class="row" style="margin-top:10px;"><span class="label">Denda Keterlambatan:</span> <span class="val" style="color:red">- Rp ${pr.totalLateDeduction.toLocaleString("id-ID")}</span></div>
                <div class="row"><span class="label">Potongan Kasbon:</span> <span class="val" style="color:red">- Rp ${pr.totalCashAdvanceDeduction.toLocaleString("id-ID")}</span></div>
                
                <div class="total">
                    <span>Gaji Bersih (Net):</span>
                    <span>Rp ${pr.netSalary.toLocaleString("id-ID")}</span>
                </div>
                
                <div style="margin-top: 60px; display: flex; justify-content: space-between; text-align: center;">
                    <div>
                        <p style="margin-bottom: 60px;">Penerima,</p>
                        <p style="text-decoration: underline;">${pr.employee?.name}</p>
                    </div>
                    <div>
                        <p style="margin-bottom: 60px;">Mengetahui,</p>
                        <p style="text-decoration: underline;">Admin / Manager</p>
                    </div>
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

            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-500">Memuat data...</div>
                ) : payrolls.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <FileText className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">Belum ada riwayat penggajian</p>
                    </div>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100 text-sm text-gray-500 uppercase tracking-wider">
                                <th className="px-6 py-4 font-semibold">Tanggal Gen.</th>
                                <th className="px-6 py-4 font-semibold">Karyawan</th>
                                <th className="px-6 py-4 font-semibold">Periode</th>
                                <th className="px-6 py-4 font-semibold text-right">Potongan</th>
                                <th className="px-6 py-4 font-semibold text-right">Gaji Bersih</th>
                                <th className="px-6 py-4 text-center font-semibold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200/50">
                            {filteredData.map((pr) => (
                                <tr key={pr.id} className="hover:bg-white/60 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                        {format(new Date(pr.date || pr.createdAt), "dd MMM yyyy")}
                                    </td>
                                    <td className="px-6 py-4 font-medium text-gray-900">
                                        {pr.employee?.name}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                                        {format(new Date(pr.periodStart), "dd/MM")} - {format(new Date(pr.periodEnd), "dd/MM/yy")}
                                    </td>
                                    <td className="px-6 py-4 text-right text-sm text-red-500 whitespace-nowrap">
                                        - {((pr.totalLateDeduction || 0) + (pr.totalCashAdvanceDeduction || 0)).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-bbc-primary whitespace-nowrap">
                                        Rp {pr.netSalary.toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-center gap-2">
                                            <button onClick={() => handlePrint(pr)} title="Cetak Slip PDF/Print" className="flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors">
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

            {/* Modal */}
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h2 className="text-xl font-bold text-bbc-primary">Generate Gaji Baru</h2>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="bg-bbc-primary/10 text-blue-800 p-3 rounded-xl text-sm mb-4">
                                Generator ini otomatis menarik denda telat presensi & melunasi kasbon terkait!
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Karyawan</label>
                                <select
                                    required
                                    className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-bbc-primary focus:outline-none bg-gray-50"
                                    value={form.employeeId}
                                    onChange={e => setForm({ ...form, employeeId: e.target.value })}
                                >
                                    <option value="">Pilih Karyawan...</option>
                                    {employees.map(emp => (
                                        <option key={emp.id} value={emp.id}>{emp.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Mulai Periode</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-bbc-primary focus:outline-none bg-gray-50"
                                        value={form.periodStart}
                                        onChange={e => setForm({ ...form, periodStart: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Akhir Periode</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-bbc-primary focus:outline-none bg-gray-50"
                                        value={form.periodEnd}
                                        onChange={e => setForm({ ...form, periodEnd: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="flex gap-3 pt-6 mt-2 border-t border-gray-100">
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
