"use client";

import { useState, useEffect, useCallback } from "react";
import { format, startOfWeek, addDays, addWeeks, subWeeks } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Calendar, ChevronLeft, ChevronRight, Zap, X, Check } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type Employee = {
    id: string;
    name: string;
    position: string;
};

type ShiftTemplate = {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    positionType: string;
    dayType: string;
};

type ScheduledShift = {
    id: string;
    employeeId: string;
    shiftTemplateId: string;
    scheduledDate: string;
    status: string;
    coveredById: string | null;
    employee: { id: string; name: string; position: string };
    shiftTemplate: ShiftTemplate;
    coveredBy: { id: string; name: string } | null;
};

const SHIFT_COLORS: Record<string, string> = {
    "Pagi Weekday":  "bg-yellow-100 text-yellow-800 border-yellow-300",
    "Sore Weekday":  "bg-orange-100 text-orange-800 border-orange-300",
    "Pagi Weekend":  "bg-green-100 text-green-800 border-green-300",
    "Sore Weekend":  "bg-teal-100 text-teal-800 border-teal-300",
    "Pagi (PT)":     "bg-sky-100 text-sky-800 border-sky-300",
    "Middle":        "bg-violet-100 text-violet-800 border-violet-300",
    "Sore (PT)":     "bg-pink-100 text-pink-800 border-pink-300",
    "Malam":         "bg-indigo-100 text-indigo-800 border-indigo-300",
};

const STATUS_COLORS: Record<string, string> = {
    SCHEDULED:  "border-l-4 border-l-blue-400",
    COVERED:    "border-l-4 border-l-green-400",
    ABSENT:     "border-l-4 border-l-red-400",
    CANCELLED:  "border-l-4 border-l-gray-400 opacity-50",
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LABELS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export default function SchedulePage() {
    const { showAlert } = useAlert();
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [templates, setTemplates] = useState<ShiftTemplate[]>([]);
    const [shifts, setShifts] = useState<ScheduledShift[]>([]);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);

    const [currentWeek, setCurrentWeek] = useState<Date>(() =>
        startOfWeek(new Date(), { weekStartsOn: 1 })
    );

    // Modal state
    const [modal, setModal] = useState<{
        employeeId: string;
        date: Date;
        existingShift: ScheduledShift | null;
    } | null>(null);
    const [modalForm, setModalForm] = useState({
        shiftTemplateId: "",
        status: "SCHEDULED",
        coveredById: "",
    });
    const [savingModal, setSavingModal] = useState(false);

    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeek, i));
    const weekStartStr = format(currentWeek, "yyyy-MM-dd");

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [empRes, tmpRes, shiftRes] = await Promise.all([
                fetch("/api/employees").then(r => r.json()),
                fetch("/api/shift-templates").then(r => r.json()),
                fetch(`/api/scheduled-shifts?weekOf=${weekStartStr}`).then(r => r.json()),
            ]);
            setEmployees(Array.isArray(empRes) ? empRes.filter((e: Employee) => e.position !== undefined) : []);
            setTemplates(Array.isArray(tmpRes) ? tmpRes : []);
            setShifts(Array.isArray(shiftRes) ? shiftRes : []);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [weekStartStr]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const getShift = (employeeId: string, day: Date) => {
        const dateStr = format(day, "yyyy-MM-dd");
        return shifts.find(s => {
            const sDate = format(new Date(s.scheduledDate), "yyyy-MM-dd");
            return s.employeeId === employeeId && sDate === dateStr;
        });
    };

    const handleGenerate = async () => {
        setGenerating(true);
        try {
            const res = await fetch("/api/scheduled-shifts/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ weekStartDate: weekStartStr }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            showAlert(`${data.created} shift dibuat, ${data.skipped} dilewati.`, { type: "success" });
            await fetchData();
        } catch (e: any) {
            showAlert(`Gagal generate: ${e.message}`, { type: "error" });
        } finally {
            setGenerating(false);
        }
    };

    const openModal = (employeeId: string, day: Date) => {
        const existingShift = getShift(employeeId, day) || null;
        setModalForm({
            shiftTemplateId: existingShift?.shiftTemplateId || "",
            status: existingShift?.status || "SCHEDULED",
            coveredById: existingShift?.coveredById || "",
        });
        setModal({ employeeId, date: day, existingShift });
    };

    const handleSaveModal = async () => {
        if (!modal) return;
        setSavingModal(true);
        try {
            if (modal.existingShift) {
                // Update existing
                await fetch(`/api/scheduled-shifts/${modal.existingShift.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        status: modalForm.status,
                        shiftTemplateId: modalForm.shiftTemplateId || undefined,
                        coveredById: modalForm.coveredById || null,
                    }),
                });
            } else {
                // Create new
                if (!modalForm.shiftTemplateId) {
                    showAlert("Pilih template shift terlebih dahulu", { type: "error" });
                    return;
                }
                await fetch("/api/scheduled-shifts", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        employeeId: modal.employeeId,
                        shiftTemplateId: modalForm.shiftTemplateId,
                        scheduledDate: format(modal.date, "yyyy-MM-dd"),
                        status: "SCHEDULED",
                    }),
                });
            }
            setModal(null);
            await fetchData();
            showAlert("Shift disimpan!", { type: "success" });
        } catch (e: any) {
            showAlert(`Gagal simpan: ${e.message}`, { type: "error" });
        } finally {
            setSavingModal(false);
        }
    };

    // Filter employees to show only barista (non-admin) positions
    const activeEmployees = employees.filter(e =>
        ["HEADBAR", "FULLTIME", "PARTTIME"].includes(e.position)
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap gap-4 justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-bbc-primary/10 text-bbc-primary rounded-xl">
                        <Calendar className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-open-sauce text-gray-800">Jadwal Shift</h1>
                        <p className="text-gray-500 text-sm mt-0.5">Kelola jadwal mingguan seluruh barista</p>
                    </div>
                </div>
                <button
                    onClick={handleGenerate}
                    disabled={generating}
                    className="flex items-center gap-2 px-5 py-2.5 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-bbc-primary/90 active:scale-95 transition-all disabled:opacity-50"
                >
                    <Zap className="w-4 h-4" />
                    {generating ? "Generating..." : "Generate Minggu Ini"}
                </button>
            </div>

            {/* Week Navigator */}
            <div className="flex items-center justify-between bg-white px-6 py-4 rounded-xl border border-gray-200 shadow-sm">
                <button onClick={() => setCurrentWeek(w => subWeeks(w, 1))} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                </button>
                <div className="text-center">
                    <p className="text-lg font-bold text-gray-800">
                        {format(currentWeek, "dd MMM", { locale: localeId })} – {format(addDays(currentWeek, 6), "dd MMM yyyy", { locale: localeId })}
                    </p>
                    <p className="text-xs text-gray-500">Klik sel untuk ubah/tambah shift</p>
                </div>
                <button onClick={() => setCurrentWeek(w => addWeeks(w, 1))} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                </button>
            </div>

            {/* Schedule Grid */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-400">Loading jadwal...</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-200">
                                    <th className="sticky left-0 bg-gray-50 text-left px-4 py-3 font-bold text-gray-600 min-w-[120px]">Hari</th>
                                    {activeEmployees.map(emp => (
                                        <th key={emp.id} className="text-center px-3 py-3 font-bold text-gray-700 min-w-[130px]">
                                            <div>{emp.name}</div>
                                            <div className={`text-[10px] font-medium mt-0.5 ${emp.position === "HEADBAR" ? "text-purple-600" : emp.position === "PARTTIME" ? "text-amber-600" : "text-blue-600"}`}>
                                                {emp.position}
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {weekDays.map((day, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50/50">
                                        <td className="sticky left-0 bg-white px-4 py-3 font-semibold text-gray-800 border-r border-gray-100">
                                            <div className="font-bold">{DAY_LABELS[idx]}</div>
                                            <div className="text-gray-400 font-normal">{format(day, "dd MMM", { locale: localeId })}</div>
                                        </td>
                                        {activeEmployees.map(emp => {
                                            const shift = getShift(emp.id, day);
                                            return (
                                                <td
                                                    key={emp.id}
                                                    className="px-2 py-2 text-center cursor-pointer"
                                                    onClick={() => openModal(emp.id, day)}
                                                >
                                                    {shift ? (
                                                        <div className={`rounded-lg px-2 py-1.5 border text-left ${SHIFT_COLORS[shift.shiftTemplate?.name] || "bg-gray-100 text-gray-700 border-gray-300"} ${STATUS_COLORS[shift.status] || ""}`}>
                                                            <div className="font-bold text-[11px] leading-tight">{shift.shiftTemplate?.name}</div>
                                                            <div className="text-[10px] opacity-75 mt-0.5">{shift.shiftTemplate?.startTime}–{shift.shiftTemplate?.endTime}</div>
                                                            {shift.status !== "SCHEDULED" && (
                                                                <div className={`text-[9px] font-bold mt-0.5 uppercase ${shift.status === "ABSENT" ? "text-red-600" : shift.status === "COVERED" ? "text-green-600" : "text-gray-500"}`}>
                                                                    {shift.status}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="rounded-lg border border-dashed border-gray-200 px-2 py-3 text-gray-300 hover:border-bbc-primary hover:text-bbc-primary transition-colors text-center text-[10px]">
                                                            + Tambah
                                                        </div>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal */}
            {modal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
                        <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-2xl">
                            <div>
                                <h2 className="text-base font-bold text-gray-800">
                                    {activeEmployees.find(e => e.id === modal.employeeId)?.name}
                                </h2>
                                <p className="text-xs text-gray-500">{format(modal.date, "EEEE, dd MMMM yyyy", { locale: localeId })}</p>
                            </div>
                            <button onClick={() => setModal(null)}><X className="w-5 h-5 text-gray-400" /></button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Template Shift</label>
                                <select
                                    value={modalForm.shiftTemplateId}
                                    onChange={e => setModalForm({ ...modalForm, shiftTemplateId: e.target.value })}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                >
                                    <option value="">Pilih shift...</option>
                                    {templates.map(t => (
                                        <option key={t.id} value={t.id}>
                                            {t.name} ({t.startTime}–{t.endTime})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {modal.existingShift && (
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
                                    <select
                                        value={modalForm.status}
                                        onChange={e => setModalForm({ ...modalForm, status: e.target.value })}
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                    >
                                        <option value="SCHEDULED">Terjadwal</option>
                                        <option value="COVERED">Diganti</option>
                                        <option value="ABSENT">Absen</option>
                                        <option value="CANCELLED">Dibatalkan</option>
                                    </select>
                                </div>
                            )}
                            {modal.existingShift && modalForm.status === "COVERED" && (
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Digantikan oleh</label>
                                    <select
                                        value={modalForm.coveredById}
                                        onChange={e => setModalForm({ ...modalForm, coveredById: e.target.value })}
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                    >
                                        <option value="">Pilih karyawan...</option>
                                        {activeEmployees
                                            .filter(e => e.id !== modal.employeeId)
                                            .map(e => (
                                                <option key={e.id} value={e.id}>{e.name}</option>
                                            ))}
                                    </select>
                                </div>
                            )}
                        </div>
                        <div className="p-5 pt-0 flex gap-3">
                            <button onClick={() => setModal(null)} className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50">
                                Batal
                            </button>
                            <button
                                onClick={handleSaveModal}
                                disabled={savingModal}
                                className="flex-1 py-2.5 bg-bbc-primary text-white rounded-xl text-sm font-bold hover:bg-bbc-primary/90 disabled:opacity-50 flex items-center justify-center gap-1.5"
                            >
                                {savingModal ? "Menyimpan..." : <><Check className="w-4 h-4" /> Simpan</>}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
