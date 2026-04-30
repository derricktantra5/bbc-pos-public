"use client";

import { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import DateRangePicker, { DateRange } from "@/components/ui/DateRangePicker";
import { startOfMonth, endOfMonth, format } from "date-fns";
import { MapPin, Image as ImageIcon, Search, Download, Pencil, Trash2, X, Save, Plus, HeartPulse } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function AttendanceReviewPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });

  const { showAlert, showConfirm } = useAlert();

  // Photo lightbox
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  // Edit modal
  const [editRecord, setEditRecord] = useState<any | null>(null);
  const [editTimestamp, setEditTimestamp] = useState("");
  const [editType, setEditType] = useState<"CLOCK_IN" | "CLOCK_OUT" | "SICK" | "LEAVE">("CLOCK_IN");
  const [editShiftType, setEditShiftType] = useState("");
  const [editShiftTemplateId, setEditShiftTemplateId] = useState("");
  const [editIsLate, setEditIsLate] = useState(false);
  const [editLateMinutes, setEditLateMinutes] = useState(0);
  const [editLatePenalty, setEditLatePenalty] = useState(0);
  const [editCustomStart, setEditCustomStart] = useState(""); // HH:MM override
  const [editCustomEnd, setEditCustomEnd] = useState(""); // HH:MM early leave
  const [editHoursWorked, setEditHoursWorked] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [shiftTemplates, setShiftTemplates] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  // Sick/Leave modal
  const [showSickLeave, setShowSickLeave] = useState(false);
  const [slEmployeeId, setSlEmployeeId] = useState("");
  const [slType, setSlType] = useState<"SICK" | "LEAVE">("SICK");
  const [slDate, setSlDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [slSaving, setSlSaving] = useState(false);

  const filteredData = records.filter((item: any) =>
    [item.employee?.name, item.employee?.role, item.type, item.shiftType]
      .some(val => val && String(val).toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const fetchData = () => {
    setLoading(true);
    fetch(
      `/api/attendance?from=${format(dateRange.from || new Date(), "yyyy-MM-dd")}&to=${format(dateRange.to || new Date(), "yyyy-MM-dd")}`
    )
      .then(res => res.json())
      .then(data => { setRecords(data); setLoading(false); })
      .catch(err => { console.error(err); setLoading(false); });
  };

  useEffect(() => { fetchData(); }, [dateRange]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetch("/api/shift-templates").then(r => r.json()).then(d => setShiftTemplates(d.filter((t: any) => t.isActive))).catch(() => {});
    fetch("/api/employees").then(r => r.json()).then(d => setEmployees(d.filter((e: any) => !e.deletedAt))).catch(() => {});
  }, []);

  const openEdit = (rec: any) => {
    setEditRecord(rec);
    const local = new Date(rec.timestamp);
    const pad = (n: number) => String(n).padStart(2, "0");
    setEditTimestamp(
      `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`
    );
    setEditType(rec.type);
    setEditShiftType(rec.shiftType || "");
    setEditShiftTemplateId(rec.shiftTemplateId || "");
    setEditIsLate(rec.isLate || false);
    setEditLateMinutes(rec.lateMinutes || 0);
    setEditLatePenalty(rec.latePenalty || 0);
    setEditCustomStart(rec.customStartTime || "");
    setEditCustomEnd(rec.customEndTime || "");
    setEditHoursWorked(rec.hoursWorked ?? null);
  };

  // Calculate hours worked from clock-in to custom clock-out
  const recalcHours = (customEnd: string) => {
    setEditCustomEnd(customEnd);
    if (!customEnd || !editTimestamp) { setEditHoursWorked(null); return; }

    const clockIn = new Date(editTimestamp);
    const [h, m] = customEnd.split(":").map(Number);
    const clockOut = new Date(clockIn);
    clockOut.setHours(h, m, 0, 0);
    // Handle overnight: if clockOut < clockIn, add 24h
    if (clockOut <= clockIn) clockOut.setDate(clockOut.getDate() + 1);

    const hours = Math.round(((clockOut.getTime() - clockIn.getTime()) / 3600000) * 10) / 10;
    setEditHoursWorked(hours);
  };

  // Recalculate late + hours worked when custom start time changes
  const recalcLate = (customStart: string) => {
    setEditCustomStart(customStart);
    if (!customStart || !editTimestamp) return;

    const clockIn = new Date(editTimestamp);
    const [h, m] = customStart.split(":").map(Number);
    const shiftStart = new Date(clockIn);
    shiftStart.setHours(h, m, 0, 0);

    // Late calculation: clock-in vs custom start
    const diffMin = Math.floor((clockIn.getTime() - shiftStart.getTime()) / 60000);
    const tolerance = shiftTemplates.find((t: any) => t.id === editShiftTemplateId)?.lateToleranceMinutes || 10;
    const late = Math.max(0, diffMin - tolerance);

    setEditIsLate(late > 0);
    setEditLateMinutes(late);
    if (late >= 60) setEditLatePenalty(50000);
    else if (late >= 30) setEditLatePenalty(30000);
    else if (late >= 10) setEditLatePenalty(10000);
    else setEditLatePenalty(0);

    // Hours worked: custom start to shift end (prorate gaji)
    const tmpl = shiftTemplates.find((t: any) => t.id === editShiftTemplateId);
    if (tmpl) {
      const [eh, em] = tmpl.endTime.split(":").map(Number);
      const shiftEnd = new Date(clockIn);
      shiftEnd.setHours(eh, em, 0, 0);
      // Handle overnight shift
      if (shiftEnd <= shiftStart) shiftEnd.setDate(shiftEnd.getDate() + 1);

      const actualStart = clockIn > shiftStart ? clockIn : shiftStart;
      const hours = Math.round(((shiftEnd.getTime() - actualStart.getTime()) / 3600000) * 10) / 10;
      setEditHoursWorked(Math.min(hours, 8));
    }
  };

  const saveEdit = async () => {
    if (!editRecord) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/attendance/${editRecord.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timestamp: new Date(editTimestamp).toISOString(),
          type: editType,
          shiftType: editShiftType || null,
          shiftTemplateId: editShiftTemplateId || null,
          isLate: editIsLate,
          lateMinutes: editLateMinutes,
          latePenalty: editLatePenalty,
          hoursWorked: editHoursWorked,
          customStartTime: editCustomStart || null,
          customEndTime: editCustomEnd || null,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Gagal update"); }
      showAlert("Absensi berhasil diubah.", { type: "success" });
      setEditRecord(null);
      fetchData();
    } catch (e: any) {
      showAlert(e.message, { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec: any) => {
    const confirmed = await showConfirm(
      `Hapus absensi ${rec.employee?.name} — ${format(new Date(rec.timestamp), "dd MMM yyyy HH:mm")}?`
    );
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/attendance/${rec.id}`, { method: "DELETE" });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Gagal hapus"); }
      showAlert("Absensi dihapus.", { type: "success" });
      setRecords(prev => prev.filter(r => r.id !== rec.id));
    } catch (e: any) {
      showAlert(e.message, { type: "error" });
    }
  };

  const handleSickLeave = async () => {
    if (!slEmployeeId) { showAlert("Pilih karyawan.", { type: "warning" }); return; }
    setSlSaving(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: slEmployeeId,
          type: slType,
          timestamp: new Date(slDate + "T09:00:00+07:00").toISOString(),
          isLate: false,
          lateMinutes: 0,
          latePenalty: 0,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Gagal"); }
      showAlert(`${slType === "SICK" ? "Sakit" : "Cuti"} berhasil dicatat!`, { type: "success" });
      setShowSickLeave(false);
      fetchData();
    } catch (e: any) {
      showAlert(e.message, { type: "error" });
    } finally {
      setSlSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div className="flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold font-open-sauce text-bbc-primary">Log Kehadiran (Absensi)</h1>
          <p className="text-gray-500 text-sm mt-1">Pantau Clock In / Clock Out karyawan secara real-time berdasarkan titik GPS dan foto Selfie.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowSickLeave(true)} className="flex items-center gap-2 px-4 py-2 bg-orange-100 text-orange-700 rounded-xl font-bold text-sm hover:bg-orange-200 active:scale-95 transition-all">
            <HeartPulse className="w-4 h-4" /> Sakit / Cuti
          </button>
          <DateRangePicker value={dateRange} onChange={setDateRange} align="right" />
        </div>
      </div>

      {/* Search + Export bar */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-md p-4 rounded-xl shadow-sm border border-white/50">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Cari karyawan, tipe shift..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
          />
        </div>
        <button
          onClick={() => downloadCSV(filteredData, "attendance_export.csv")}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="bg-white ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                <th className="px-6 py-4">Karyawan</th>
                <th className="px-6 py-4">Tanggal & Waktu</th>
                <th className="px-6 py-4">Tipe</th>
                <th className="px-6 py-4">Lokasi / GPS</th>
                <th className="px-6 py-4">Telat</th>
                <th className="px-6 py-4 text-center">Selfie</th>
                <th className="px-6 py-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500">Memuat data...</td></tr>
              ) : filteredData.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500">Tidak ada data absensi.</td></tr>
              ) : filteredData.map((rec) => (
                <tr key={rec.id} className="hover:bg-gray-50 transition-colors group">
                  <td className="px-6 py-4">
                    <p className="font-bold text-gray-900">{rec.employee?.name}</p>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">{rec.employee?.role}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm font-bold text-gray-900">{format(new Date(rec.timestamp), "dd MMM yyyy")}</p>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">{format(new Date(rec.timestamp), "HH:mm:ss")}</p>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                        rec.type === "CLOCK_IN" ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"
                      }`}>
                        {rec.type.replace("_", " ")}
                      </span>
                      {rec.shiftType && (
                        <span className="text-[10px] text-gray-400">
                          {rec.shiftType}
                          {rec.shiftTemplate && (
                            <span className="ml-1 text-gray-300">({rec.shiftTemplate.startTime}–{rec.shiftTemplate.endTime})</span>
                          )}
                        </span>
                      )}
                      {rec.isOutOfRange && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-orange-100 text-orange-700 whitespace-nowrap">
                          ⚠️ Luar Radius
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {rec.latitude && rec.longitude ? (
                      <a
                        href={`https://maps.google.com/?q=${rec.latitude},${rec.longitude}`}
                        target="_blank"
                        className="inline-flex items-center text-xs font-bold text-bbc-primary hover:text-bbc-primary/80 bg-bbc-primary/10 px-3 py-1.5 rounded-md transition border border-bbc-primary/20"
                      >
                        <MapPin className="w-3.5 h-3.5 mr-1.5" /> Lihat di Peta
                      </a>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {rec.type !== "CLOCK_IN" ? (
                      <span className="text-gray-300">—</span>
                    ) : (
                      <div className="space-y-1">
                        {/* Late badge */}
                        {rec.isLate ? (
                          <div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                              Telat {rec.lateMinutes} mnt
                            </span>
                            {rec.latePenalty > 0 && (
                              <p className="text-[10px] text-red-500 font-bold">-Rp {rec.latePenalty.toLocaleString("id-ID")}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] text-green-600 font-bold">Tepat</span>
                        )}
                        {/* Early leave badge */}
                        {rec.hoursWorked != null && (
                          <span className="block px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 w-fit">
                            {rec.hoursWorked}h / 8h
                          </span>
                        )}
                        {/* Custom override badge */}
                        {(rec.customStartTime || rec.customEndTime) && (
                          <span className="block px-2 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-700 w-fit">
                            CUSTOM{rec.customStartTime ? ` masuk ${rec.customStartTime}` : ""}{rec.customEndTime ? ` pulang ${rec.customEndTime}` : ""}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    {rec.photoUrl ? (
                      <button
                        onClick={() => setSelectedPhoto(rec.photoUrl)}
                        className="p-2 border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-bbc-primary transition"
                      >
                        <ImageIcon className="w-5 h-5" />
                      </button>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => openEdit(rec)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(rec)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Photo lightbox */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedPhoto(null)}>
          <div className="bg-white rounded-xl shadow-2xl p-2 max-w-sm w-full" onClick={e => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={selectedPhoto} alt="Selfie Absen" className="w-full rounded-lg" />
            <button onClick={() => setSelectedPhoto(null)} className="mt-3 w-full bg-red-50 text-red-600 p-2 rounded-lg font-bold hover:bg-red-100">
              Tutup Foto
            </button>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-900">Edit Absensi</h2>
              <button onClick={() => setEditRecord(null)} className="p-1 rounded hover:bg-gray-100">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <p className="text-sm text-gray-500">{editRecord.employee?.name}</p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Waktu</label>
                <input
                  type="datetime-local"
                  value={editTimestamp}
                  onChange={e => setEditTimestamp(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Tipe</label>
                <select
                  value={editType}
                  onChange={e => setEditType(e.target.value as "CLOCK_IN" | "CLOCK_OUT")}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                >
                  <option value="CLOCK_IN">CLOCK IN</option>
                  <option value="CLOCK_OUT">CLOCK OUT</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Shift Template</label>
                <select
                  value={editShiftTemplateId}
                  onChange={e => {
                    setEditShiftTemplateId(e.target.value);
                    const tmpl = shiftTemplates.find((t: any) => t.id === e.target.value);
                    if (tmpl) setEditShiftType(tmpl.name);
                  }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                >
                  <option value="">— Pilih shift —</option>
                  {shiftTemplates.map((t: any) => (
                    <option key={t.id} value={t.id}>{t.name} ({t.startTime}–{t.endTime})</option>
                  ))}
                </select>
              </div>

              {/* Custom override section */}
              <div className="bg-gray-50 p-3 rounded-xl space-y-3 border border-gray-200">
                <p className="text-xs font-bold text-gray-600 uppercase tracking-wide">Custom Override</p>

                {/* Custom Jam Masuk */}
                <div>
                  <label className="block text-[10px] font-semibold text-amber-700 mb-1">Jam Masuk (override telat)</label>
                  <div className="flex gap-2 items-center">
                    <input type="time" value={editCustomStart} onChange={e => recalcLate(e.target.value)}
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400" />
                    {editCustomStart && (
                      <button type="button" onClick={() => { setEditCustomStart(""); setEditIsLate(false); setEditLateMinutes(0); setEditLatePenalty(0); }}
                        className="text-[10px] text-gray-400 hover:text-red-500">Reset</button>
                    )}
                  </div>
                </div>

                {/* Custom Jam Pulang */}
                <div>
                  <label className="block text-[10px] font-semibold text-blue-700 mb-1">Jam Pulang (izin pulang cepat)</label>
                  <div className="flex gap-2 items-center">
                    <input type="time" value={editCustomEnd} onChange={e => recalcHours(e.target.value)}
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400" />
                    {editCustomEnd && (
                      <button type="button" onClick={() => { setEditCustomEnd(""); setEditHoursWorked(null); }}
                        className="text-[10px] text-gray-400 hover:text-red-500">Reset</button>
                    )}
                  </div>
                </div>

                {/* Result summary */}
                {(editCustomStart || editCustomEnd) && (
                  <div className="bg-white p-2 rounded-lg border border-gray-100 space-y-1">
                    {editCustomStart && (
                      <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Telat</span>
                        <span className={`font-bold ${editIsLate ? "text-red-600" : "text-green-600"}`}>
                          {editIsLate ? `${editLateMinutes} mnt → Rp ${editLatePenalty.toLocaleString("id-ID")}` : "Tidak telat"}
                        </span>
                      </div>
                    )}
                    {editHoursWorked != null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Jam kerja</span>
                        <span className={`font-bold ${editHoursWorked < 8 ? "text-blue-600" : "text-green-600"}`}>
                          {editHoursWorked}h / 8h ({Math.round(editHoursWorked / 8 * 100)}%)
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditRecord(null)} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm font-semibold hover:bg-gray-50">
                Batal
              </button>
              <button
                onClick={saveEdit}
                disabled={saving}
                className="flex-1 bg-bbc-primary text-white rounded-lg py-2 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 hover:bg-bbc-primary/90"
              >
                <Save className="w-4 h-4" /> {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sick/Leave Modal */}
      {showSickLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-orange-50">
              <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <HeartPulse className="w-5 h-5 text-orange-600" /> Catat Sakit / Cuti
              </h2>
              <button onClick={() => setShowSickLeave(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Karyawan</label>
                <select value={slEmployeeId} onChange={e => setSlEmployeeId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="">Pilih karyawan...</option>
                  {employees.map((e: any) => <option key={e.id} value={e.id}>{e.name} ({e.position})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipe</label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSlType("SICK")}
                    className={`flex-1 py-2.5 rounded-lg font-bold text-sm transition-all ${slType === "SICK" ? "bg-red-100 text-red-700 border-2 border-red-300" : "bg-gray-100 text-gray-500 border-2 border-transparent"}`}>
                    Sakit
                  </button>
                  <button type="button" onClick={() => setSlType("LEAVE")}
                    className={`flex-1 py-2.5 rounded-lg font-bold text-sm transition-all ${slType === "LEAVE" ? "bg-blue-100 text-blue-700 border-2 border-blue-300" : "bg-gray-100 text-gray-500 border-2 border-transparent"}`}>
                    Cuti
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal</label>
                <input type="date" value={slDate} onChange={e => setSlDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              </div>
              <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg">
                Karyawan akan tetap mendapat <strong>1x gaji pokok shift</strong> tanpa uang makan dan tanpa denda telat.
              </p>
              <button onClick={handleSickLeave} disabled={slSaving}
                className="w-full py-3 bg-orange-600 text-white rounded-xl font-bold shadow-md hover:bg-orange-700 disabled:opacity-50 active:scale-95 transition-all flex items-center justify-center gap-2">
                {slSaving ? "Menyimpan..." : <><Save className="w-4 h-4" /> Simpan</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
