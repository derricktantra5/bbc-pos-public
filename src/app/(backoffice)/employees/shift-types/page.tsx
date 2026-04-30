"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, ToggleLeft, ToggleRight, Clock, Pencil, Check, X, AlertCircle } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type ShiftTemplate = {
    id: string;
    name: string;
    positionType: string;
    dayType: string;
    startTime: string;
    endTime: string;
    isLongShift: boolean;
    wageMultiplier: number;
    lateToleranceMinutes: number;
    isActive: boolean;
    createdAt: string;
};

type LatePenaltyRule = {
    id: string;
    minMinutes: number;
    maxMinutes: number | null;
    penaltyAmount: number;
};

const POSITION_LABELS: Record<string, string> = {
    ALL: "Semua",
    FULLTIME: "Full-Time",
    PARTTIME: "Part-Time",
};

const DAY_LABELS: Record<string, string> = {
    ALL: "Semua Hari",
    WEEKDAY: "Weekday",
    WEEKEND: "Weekend",
};

const POSITION_COLORS: Record<string, string> = {
    ALL: "bg-gray-100 text-gray-700",
    FULLTIME: "bg-blue-100 text-blue-700",
    PARTTIME: "bg-amber-100 text-amber-700",
};

const DAY_COLORS: Record<string, string> = {
    ALL: "bg-gray-100 text-gray-700",
    WEEKDAY: "bg-green-100 text-green-700",
    WEEKEND: "bg-purple-100 text-purple-700",
};

const emptyForm = {
    name: "",
    positionType: "ALL",
    dayType: "ALL",
    startTime: "08:00",
    endTime: "16:00",
    isLongShift: false,
    wageMultiplier: 1.0,
    lateToleranceMinutes: 0,
};

export default function ShiftTypesPage() {
    const { showAlert, showConfirm } = useAlert();
    const [templates, setTemplates] = useState<ShiftTemplate[]>([]);
    const [penaltyRules, setPenaltyRules] = useState<LatePenaltyRule[]>([]);
    const [loading, setLoading] = useState(true);

    // Template form state
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);

    // Penalty rule edit state
    const [editingPenaltyId, setEditingPenaltyId] = useState<string | null>(null);
    const [penaltyForm, setPenaltyForm] = useState<Partial<LatePenaltyRule>>({});
    const [addingPenalty, setAddingPenalty] = useState(false);
    const [newPenaltyForm, setNewPenaltyForm] = useState({ minMinutes: 0, maxMinutes: "" as number | "", penaltyAmount: 0 });

    const fetchData = async () => {
        try {
            const [tRes, pRes] = await Promise.all([
                fetch("/api/shift-templates"),
                fetch("/api/late-penalty-rules"),
            ]);
            if (tRes.ok) setTemplates(await tRes.json());
            if (pRes.ok) setPenaltyRules(await pRes.json());
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    const handleSaveTemplate = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const url = editingId ? `/api/shift-templates/${editingId}` : "/api/shift-templates";
            const method = editingId ? "PATCH" : "POST";
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...form, lateToleranceMinutes: Number(form.lateToleranceMinutes) }),
            });
            if (!res.ok) throw new Error("Failed");
            setShowForm(false);
            setEditingId(null);
            setForm(emptyForm);
            await fetchData();
            showAlert(editingId ? "Template diperbarui!" : "Template ditambahkan!", { type: "success" });
        } catch {
            showAlert("Gagal menyimpan template", { type: "error" });
        } finally {
            setSaving(false);
        }
    };

    const handleToggleActive = async (t: ShiftTemplate) => {
        try {
            await fetch(`/api/shift-templates/${t.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isActive: !t.isActive }),
            });
            await fetchData();
        } catch {
            showAlert("Gagal update status", { type: "error" });
        }
    };

    const handleDelete = async (t: ShiftTemplate) => {
        const confirmed = await showConfirm(`Nonaktifkan template "${t.name}"?`, { title: "Konfirmasi" });
        if (!confirmed) return;
        try {
            await fetch(`/api/shift-templates/${t.id}`, { method: "DELETE" });
            await fetchData();
            showAlert("Template dinonaktifkan.", { type: "success" });
        } catch {
            showAlert("Gagal hapus", { type: "error" });
        }
    };

    const startEditTemplate = (t: ShiftTemplate) => {
        setForm({
            name: t.name,
            positionType: t.positionType,
            dayType: t.dayType,
            startTime: t.startTime,
            endTime: t.endTime,
            isLongShift: t.isLongShift,
            wageMultiplier: t.wageMultiplier ?? 1.0,
            lateToleranceMinutes: t.lateToleranceMinutes,
        });
        setEditingId(t.id);
        setShowForm(true);
    };

    // ── Penalty Rule Handlers ──
    const handleSavePenalty = async (rule: LatePenaltyRule) => {
        try {
            const res = await fetch(`/api/late-penalty-rules/${rule.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(penaltyForm),
            });
            if (!res.ok) throw new Error("Failed");
            setEditingPenaltyId(null);
            setPenaltyForm({});
            await fetchData();
            showAlert("Aturan diperbarui!", { type: "success" });
        } catch {
            showAlert("Gagal update aturan", { type: "error" });
        }
    };

    const handleDeletePenalty = async (rule: LatePenaltyRule) => {
        const confirmed = await showConfirm(`Hapus aturan denda ${rule.minMinutes}-${rule.maxMinutes ?? "∞"} menit?`, { title: "Hapus Aturan" });
        if (!confirmed) return;
        try {
            await fetch(`/api/late-penalty-rules/${rule.id}`, { method: "DELETE" });
            await fetchData();
            showAlert("Aturan dihapus.", { type: "success" });
        } catch {
            showAlert("Gagal hapus", { type: "error" });
        }
    };

    const handleAddPenalty = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await fetch("/api/late-penalty-rules", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    minMinutes: Number(newPenaltyForm.minMinutes),
                    maxMinutes: newPenaltyForm.maxMinutes === "" ? null : Number(newPenaltyForm.maxMinutes),
                    penaltyAmount: Number(newPenaltyForm.penaltyAmount),
                }),
            });
            if (!res.ok) throw new Error("Failed");
            setAddingPenalty(false);
            setNewPenaltyForm({ minMinutes: 0, maxMinutes: "", penaltyAmount: 0 });
            await fetchData();
            showAlert("Aturan ditambahkan!", { type: "success" });
        } catch {
            showAlert("Gagal tambah aturan", { type: "error" });
        }
    };

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary flex items-center gap-2">
                        <Clock className="w-8 h-8" /> Shift Templates
                    </h1>
                    <p className="text-gray-600 mt-1">Kelola template shift dan aturan denda keterlambatan</p>
                </div>
                <button
                    onClick={() => { setShowForm(true); setEditingId(null); setForm(emptyForm); }}
                    className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-xl font-bold text-sm shadow-md hover:bg-bbc-primary/90 active:scale-95 transition-all"
                >
                    <Plus className="w-4 h-4" /> Tambah Template
                </button>
            </div>

            {/* Add/Edit Form Modal */}
            {showForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
                        <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-2xl">
                            <h2 className="text-lg font-bold text-bbc-primary">{editingId ? "Edit" : "Tambah"} Shift Template</h2>
                            <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-gray-400 hover:text-gray-600" /></button>
                        </div>
                        <form onSubmit={handleSaveTemplate} className="p-5 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Shift</label>
                                <input
                                    required
                                    type="text"
                                    value={form.name}
                                    onChange={e => setForm({ ...form, name: e.target.value })}
                                    placeholder="Pagi Weekday"
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Tipe Posisi</label>
                                    <select
                                        value={form.positionType}
                                        onChange={e => setForm({ ...form, positionType: e.target.value })}
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                    >
                                        <option value="ALL">Semua</option>
                                        <option value="FULLTIME">Full-Time</option>
                                        <option value="PARTTIME">Part-Time</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Tipe Hari</label>
                                    <select
                                        value={form.dayType}
                                        onChange={e => setForm({ ...form, dayType: e.target.value })}
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                    >
                                        <option value="ALL">Semua Hari</option>
                                        <option value="WEEKDAY">Weekday</option>
                                        <option value="WEEKEND">Weekend</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Jam Mulai</label>
                                    <input
                                        type="text"
                                        value={form.startTime}
                                        onChange={e => setForm({ ...form, startTime: e.target.value })}
                                        placeholder="08:30"
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Jam Selesai</label>
                                    <input
                                        type="text"
                                        value={form.endTime}
                                        onChange={e => setForm({ ...form, endTime: e.target.value })}
                                        placeholder="16:45"
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                    />
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <label className="flex items-center gap-2 text-sm cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.isLongShift}
                                        onChange={e => setForm({ ...form, isLongShift: e.target.checked })}
                                        className="w-4 h-4 rounded accent-bbc-primary"
                                    />
                                    Long Shift (2x rate)
                                </label>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">
                                    Wage Multiplier <span className="text-gray-400 font-normal">(½ shift = 0.5 · normal = 1 · long = 2)</span>
                                </label>
                                <input
                                    type="number"
                                    min={0.1}
                                    max={3}
                                    step={0.5}
                                    value={form.wageMultiplier}
                                    onChange={e => setForm({ ...form, wageMultiplier: Number(e.target.value) })}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Toleransi Terlambat (menit)</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={form.lateToleranceMinutes}
                                    onChange={e => setForm({ ...form, lateToleranceMinutes: Number(e.target.value) })}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary"
                                />
                            </div>
                            <div className="flex gap-3 pt-2 border-t border-gray-100">
                                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2 border border-gray-300 text-gray-700 rounded-xl text-sm font-medium">
                                    Batal
                                </button>
                                <button type="submit" disabled={saving} className="flex-1 py-2 bg-bbc-primary text-white rounded-xl text-sm font-bold disabled:opacity-50">
                                    {saving ? "Menyimpan..." : "Simpan"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Shift Templates Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
                    <h2 className="font-bold text-gray-800">Template Shift ({templates.length})</h2>
                </div>
                {loading ? (
                    <div className="p-8 text-center text-gray-400">Loading...</div>
                ) : templates.length === 0 ? (
                    <div className="p-8 text-center text-gray-400">Belum ada template shift.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Nama Shift</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Posisi</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Hari</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Jam Mulai</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Jam Selesai</th>
                                    <th className="text-center px-4 py-3 font-semibold text-gray-600">Long</th>
                                    <th className="text-center px-4 py-3 font-semibold text-gray-600">Rate</th>
                                    <th className="text-center px-4 py-3 font-semibold text-gray-600">Toleransi</th>
                                    <th className="text-center px-4 py-3 font-semibold text-gray-600">Aktif</th>
                                    <th className="px-4 py-3" />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {templates.map(t => (
                                    <tr key={t.id} className={`hover:bg-gray-50 transition-colors ${!t.isActive ? "opacity-50" : ""}`}>
                                        <td className="px-4 py-3 font-semibold text-gray-900">{t.name}</td>
                                        <td className="px-4 py-3">
                                            <span className={`text-xs font-bold px-2 py-1 rounded-full ${POSITION_COLORS[t.positionType] || "bg-gray-100 text-gray-700"}`}>
                                                {POSITION_LABELS[t.positionType] || t.positionType}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`text-xs font-bold px-2 py-1 rounded-full ${DAY_COLORS[t.dayType] || "bg-gray-100 text-gray-700"}`}>
                                                {DAY_LABELS[t.dayType] || t.dayType}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 font-mono text-gray-800">{t.startTime}</td>
                                        <td className="px-4 py-3 font-mono text-gray-800">{t.endTime}</td>
                                        <td className="px-4 py-3 text-center">
                                            {t.isLongShift ? <span className="text-xs font-bold bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">2x</span> : <span className="text-gray-300">—</span>}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                                (t.wageMultiplier ?? 1) < 1 ? "bg-blue-100 text-blue-700" :
                                                (t.wageMultiplier ?? 1) > 1 ? "bg-orange-100 text-orange-700" :
                                                "bg-gray-100 text-gray-600"
                                            }`}>{t.wageMultiplier ?? 1}x</span>
                                        </td>
                                        <td className="px-4 py-3 text-center text-gray-700">{t.lateToleranceMinutes} mnt</td>
                                        <td className="px-4 py-3 text-center">
                                            <button onClick={() => handleToggleActive(t)}>
                                                {t.isActive
                                                    ? <ToggleRight className="w-5 h-5 text-green-500 inline" />
                                                    : <ToggleLeft className="w-5 h-5 text-gray-400 inline" />}
                                            </button>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <button onClick={() => startEditTemplate(t)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                                    <Pencil className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => handleDelete(t)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Late Penalty Rules Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                    <div>
                        <h2 className="font-bold text-gray-800 flex items-center gap-2">
                            <AlertCircle className="w-5 h-5 text-red-500" />
                            Aturan Denda Keterlambatan
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">Denda dihitung otomatis berdasarkan menit terlambat</p>
                    </div>
                    <button
                        onClick={() => setAddingPenalty(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg font-bold text-xs hover:bg-red-700 active:scale-95 transition-all"
                    >
                        <Plus className="w-3.5 h-3.5" /> Tambah Aturan
                    </button>
                </div>
                <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                            <th className="text-left px-4 py-3 font-semibold text-gray-600">Min Menit Terlambat</th>
                            <th className="text-left px-4 py-3 font-semibold text-gray-600">Maks Menit Terlambat</th>
                            <th className="text-left px-4 py-3 font-semibold text-gray-600">Denda</th>
                            <th className="px-4 py-3" />
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {penaltyRules.map(rule => (
                            <tr key={rule.id} className="hover:bg-gray-50 transition-colors">
                                {editingPenaltyId === rule.id ? (
                                    <>
                                        <td className="px-4 py-2">
                                            <input
                                                type="number"
                                                value={penaltyForm.minMinutes ?? rule.minMinutes}
                                                onChange={e => setPenaltyForm({ ...penaltyForm, minMinutes: Number(e.target.value) })}
                                                className="w-24 border border-gray-300 rounded px-2 py-1 text-sm"
                                            />
                                        </td>
                                        <td className="px-4 py-2">
                                            <input
                                                type="number"
                                                value={penaltyForm.maxMinutes ?? (rule.maxMinutes ?? "")}
                                                onChange={e => setPenaltyForm({ ...penaltyForm, maxMinutes: e.target.value === "" ? undefined : Number(e.target.value) })}
                                                placeholder="∞"
                                                className="w-24 border border-gray-300 rounded px-2 py-1 text-sm"
                                            />
                                        </td>
                                        <td className="px-4 py-2">
                                            <input
                                                type="number"
                                                value={penaltyForm.penaltyAmount ?? rule.penaltyAmount}
                                                onChange={e => setPenaltyForm({ ...penaltyForm, penaltyAmount: Number(e.target.value) })}
                                                className="w-32 border border-gray-300 rounded px-2 py-1 text-sm"
                                            />
                                        </td>
                                        <td className="px-4 py-2 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <button onClick={() => handleSavePenalty(rule)} className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg">
                                                    <Check className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => { setEditingPenaltyId(null); setPenaltyForm({}); }} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg">
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </>
                                ) : (
                                    <>
                                        <td className="px-4 py-3 font-mono text-gray-800">{rule.minMinutes} menit</td>
                                        <td className="px-4 py-3 font-mono text-gray-800">{rule.maxMinutes != null ? `${rule.maxMinutes} menit` : "∞ (tidak terbatas)"}</td>
                                        <td className="px-4 py-3 font-bold text-red-600">Rp {rule.penaltyAmount.toLocaleString("id-ID")}</td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <button
                                                    onClick={() => { setEditingPenaltyId(rule.id); setPenaltyForm({}); }}
                                                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => handleDeletePenalty(rule)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </>
                                )}
                            </tr>
                        ))}
                        {addingPenalty && (
                            <tr className="bg-blue-50">
                                <td className="px-4 py-2">
                                    <input
                                        type="number"
                                        value={newPenaltyForm.minMinutes}
                                        onChange={e => setNewPenaltyForm({ ...newPenaltyForm, minMinutes: Number(e.target.value) })}
                                        placeholder="Min menit"
                                        className="w-24 border border-gray-300 rounded px-2 py-1 text-sm"
                                    />
                                </td>
                                <td className="px-4 py-2">
                                    <input
                                        type="number"
                                        value={newPenaltyForm.maxMinutes}
                                        onChange={e => setNewPenaltyForm({ ...newPenaltyForm, maxMinutes: e.target.value === "" ? "" : Number(e.target.value) })}
                                        placeholder="∞"
                                        className="w-24 border border-gray-300 rounded px-2 py-1 text-sm"
                                    />
                                </td>
                                <td className="px-4 py-2">
                                    <input
                                        type="number"
                                        value={newPenaltyForm.penaltyAmount}
                                        onChange={e => setNewPenaltyForm({ ...newPenaltyForm, penaltyAmount: Number(e.target.value) })}
                                        placeholder="Jumlah denda"
                                        className="w-32 border border-gray-300 rounded px-2 py-1 text-sm"
                                    />
                                </td>
                                <td className="px-4 py-2 text-right">
                                    <form onSubmit={handleAddPenalty} className="flex items-center justify-end gap-1">
                                        <button type="submit" className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg">
                                            <Check className="w-4 h-4" />
                                        </button>
                                        <button type="button" onClick={() => setAddingPenalty(false)} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg">
                                            <X className="w-4 h-4" />
                                        </button>
                                    </form>
                                </td>
                            </tr>
                        )}
                        {penaltyRules.length === 0 && !addingPenalty && (
                            <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-400 text-sm">Belum ada aturan denda. Tambahkan di atas.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
