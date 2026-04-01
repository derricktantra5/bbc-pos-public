"use client";

import React, { useEffect, useState, useCallback } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, Edit2, Trash2, Users, Search, Download, ChevronDown, ChevronUp, Gift } from "lucide-react";
import EmployeeFormModal, { EmployeeFormData } from "@/components/EmployeeFormModal";
import { useAlert } from "@/components/ui/AlertContext";

type Allowance = {
    id?: string;
    mealPerShift: number;
    mealLongShiftX2: boolean;
    transportMonthly: number;
    revenueBonus: boolean;
    revenueBonusRate: number;
    punctualityBonus: number;
};

const POSITION_LABELS: Record<string, string> = {
    HEADBAR: "Head Bar",
    FULLTIME: "Full-Time",
    PARTTIME: "Part-Time",
};

const POSITION_COLORS: Record<string, string> = {
    HEADBAR:  "bg-purple-100 text-purple-700",
    FULLTIME: "bg-blue-100 text-blue-700",
    PARTTIME: "bg-amber-100 text-amber-700",
};

export default function EmployeesPage() {
    const [employees, setEmployees] = useState<EmployeeFormData[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [expandedAllowanceId, setExpandedAllowanceId] = useState<string | null>(null);
    const [allowanceData, setAllowanceData] = useState<Record<string, Allowance>>({});
    const [editingAllowance, setEditingAllowance] = useState<Record<string, boolean>>({});
    const [allowanceForm, setAllowanceForm] = useState<Record<string, Allowance>>({});
    const [savingAllowance, setSavingAllowance] = useState<string | null>(null);

    const filteredData = employees.filter((item: any) =>
        Object.values(item).some(val =>
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selected, setSelected] = useState<EmployeeFormData | null>(null);
    const { showConfirm, showAlert } = useAlert();

    const fetchEmployees = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/employees");
            const data = await res.json();
            setEmployees(Array.isArray(data) ? data : []);
        } catch { } finally { setLoading(false); }
    }, []);

    useEffect(() => { fetchEmployees(); }, [fetchEmployees]);

    const handleDelete = async (id: string | undefined) => {
        if (!id) return;
        const confirmed = await showConfirm("Delete this employee?", { destructive: true });
        if (!confirmed) return;
        await fetch(`/api/employees/${id}`, { method: "DELETE" });
        fetchEmployees();
    };

    const toggleAllowance = async (emp: EmployeeFormData) => {
        if (!emp.id) return;
        if (expandedAllowanceId === emp.id) {
            setExpandedAllowanceId(null);
            return;
        }
        setExpandedAllowanceId(emp.id);
        if (!allowanceData[emp.id]) {
            try {
                const res = await fetch(`/api/employees/${emp.id}/allowance`);
                const data = await res.json();
                setAllowanceData(prev => ({ ...prev, [emp.id!]: data }));
                setAllowanceForm(prev => ({ ...prev, [emp.id!]: { ...data } }));
            } catch {
                showAlert("Gagal load allowance", { type: "error" });
            }
        } else {
            setAllowanceForm(prev => ({ ...prev, [emp.id!]: { ...allowanceData[emp.id!] } }));
        }
    };

    const handleSaveAllowance = async (empId: string) => {
        setSavingAllowance(empId);
        try {
            const form = allowanceForm[empId];
            const res = await fetch(`/api/employees/${empId}/allowance`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            if (!res.ok) throw new Error("Failed");
            const data = await res.json();
            setAllowanceData(prev => ({ ...prev, [empId]: data }));
            setEditingAllowance(prev => ({ ...prev, [empId]: false }));
            showAlert("Tunjangan disimpan!", { type: "success" });
        } catch {
            showAlert("Gagal simpan tunjangan", { type: "error" });
        } finally {
            setSavingAllowance(null);
        }
    };

    const updateAllowanceForm = (empId: string, field: keyof Allowance, value: unknown) => {
        setAllowanceForm(prev => ({
            ...prev,
            [empId]: { ...prev[empId], [field]: value },
        }));
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Employees</h1>
                    <p className="text-gray-600 mt-1">Manage staff, payroll base, and view kasbon balance.</p>
                </div>
                <button onClick={() => { setSelected(null); setIsModalOpen(true); }} className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150">
                    <Plus className="w-5 h-5" /> Add Employee
                </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-md p-4 rounded-xl shadow-sm border border-white/50">
                <div className="relative w-full sm:w-96">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                    />
                </div>
                <button
                    onClick={() => downloadCSV(filteredData, "employees_export.csv")}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
                >
                    <Download className="w-4 h-4" />
                    Export CSV
                </button>
            </div>

            <div className="bg-white ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-gray-500 font-medium">Loading employees...</div>
                ) : employees.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <Users className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">No employees found</p>
                        <p className="text-sm mt-1">Click &quot;Add Employee&quot; to register staff members.</p>
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {filteredData.map((emp) => {
                            const isExpanded = expandedAllowanceId === emp.id;
                            const aForm = allowanceForm[emp.id!];
                            const isEditing = editingAllowance[emp.id!] || false;

                            return (
                                <div key={emp.id} className="bg-white">
                                    {/* Employee Row */}
                                    <div className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition-colors">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <p className="font-bold text-gray-900">{emp.name}</p>
                                                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${POSITION_COLORS[(emp as any).position] || "bg-gray-100 text-gray-700"}`}>
                                                    {POSITION_LABELS[(emp as any).position] || (emp as any).position || "—"}
                                                </span>
                                                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${(emp as any).wageType === "PER_SHIFT" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}>
                                                    {(emp as any).wageType === "PER_SHIFT" ? `Rp ${((emp as any).shiftRate || 0).toLocaleString("id-ID")}/shift` : `Rp ${(emp.baseSalary || 0).toLocaleString("id-ID")}/bln`}
                                                </span>
                                            </div>
                                            {(emp as any).kasbonBal > 0 && (
                                                <p className="text-xs text-orange-600 font-medium mt-0.5">
                                                    Kasbon: Rp {(emp as any).kasbonBal.toLocaleString("id-ID")}
                                                </p>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                onClick={() => toggleAllowance(emp)}
                                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${isExpanded ? "bg-bbc-primary text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                                                title="Tunjangan & Bonus"
                                            >
                                                <Gift className="w-3.5 h-3.5" />
                                                Tunjangan
                                                {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                            </button>
                                            <button onClick={() => { setSelected(emp); setIsModalOpen(true); }} className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors">
                                                <Edit2 className="w-4 h-4" />
                                            </button>
                                            <button onClick={() => handleDelete(emp.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors">
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Tunjangan & Bonus Expandable Section */}
                                    {isExpanded && (
                                        <div className="px-6 pb-5 bg-gray-50 border-t border-gray-100">
                                            <div className="pt-4">
                                                <div className="flex justify-between items-center mb-3">
                                                    <h3 className="text-sm font-bold text-gray-700 flex items-center gap-2">
                                                        <Gift className="w-4 h-4 text-bbc-primary" />
                                                        Tunjangan &amp; Bonus — {emp.name}
                                                    </h3>
                                                    {!isEditing ? (
                                                        <button
                                                            onClick={() => setEditingAllowance(prev => ({ ...prev, [emp.id!]: true }))}
                                                            className="text-xs px-3 py-1 bg-white border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-100 font-medium"
                                                        >
                                                            Edit
                                                        </button>
                                                    ) : (
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => setEditingAllowance(prev => ({ ...prev, [emp.id!]: false }))}
                                                                className="text-xs px-3 py-1 bg-white border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-100 font-medium"
                                                            >
                                                                Batal
                                                            </button>
                                                            <button
                                                                onClick={() => handleSaveAllowance(emp.id!)}
                                                                disabled={savingAllowance === emp.id}
                                                                className="text-xs px-3 py-1 bg-bbc-primary text-white rounded-lg hover:bg-bbc-primary/90 font-bold disabled:opacity-50"
                                                            >
                                                                {savingAllowance === emp.id ? "Menyimpan..." : "Simpan"}
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                {aForm ? (
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                                        {/* Meal per Shift */}
                                                        <div className="bg-white rounded-lg p-3 border border-gray-200">
                                                            <p className="text-xs text-gray-500 font-medium mb-1">Uang Makan / Shift</p>
                                                            {isEditing ? (
                                                                <input
                                                                    type="number"
                                                                    value={aForm.mealPerShift}
                                                                    onChange={e => updateAllowanceForm(emp.id!, "mealPerShift", Number(e.target.value))}
                                                                    className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-bbc-primary"
                                                                />
                                                            ) : (
                                                                <p className="font-bold text-gray-900">Rp {aForm.mealPerShift.toLocaleString("id-ID")}</p>
                                                            )}
                                                        </div>

                                                        {/* Meal Long Shift x2 */}
                                                        <div className="bg-white rounded-lg p-3 border border-gray-200 flex items-center justify-between">
                                                            <div>
                                                                <p className="text-xs text-gray-500 font-medium">Makan Long Shift 2x</p>
                                                                {!isEditing && <p className="font-bold text-gray-900 mt-1">{aForm.mealLongShiftX2 ? "Ya" : "Tidak"}</p>}
                                                            </div>
                                                            {isEditing && (
                                                                <input
                                                                    type="checkbox"
                                                                    checked={aForm.mealLongShiftX2}
                                                                    onChange={e => updateAllowanceForm(emp.id!, "mealLongShiftX2", e.target.checked)}
                                                                    className="w-4 h-4 accent-bbc-primary"
                                                                />
                                                            )}
                                                        </div>

                                                        {/* Transport Monthly */}
                                                        <div className="bg-white rounded-lg p-3 border border-gray-200">
                                                            <p className="text-xs text-gray-500 font-medium mb-1">Tunjangan Transport / Bulan</p>
                                                            {isEditing ? (
                                                                <input
                                                                    type="number"
                                                                    value={aForm.transportMonthly}
                                                                    onChange={e => updateAllowanceForm(emp.id!, "transportMonthly", Number(e.target.value))}
                                                                    className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-bbc-primary"
                                                                />
                                                            ) : (
                                                                <p className="font-bold text-gray-900">Rp {aForm.transportMonthly.toLocaleString("id-ID")}</p>
                                                            )}
                                                        </div>

                                                        {/* Punctuality Bonus */}
                                                        <div className="bg-white rounded-lg p-3 border border-gray-200">
                                                            <p className="text-xs text-gray-500 font-medium mb-1">Bonus Kerajinan (0 telat)</p>
                                                            {isEditing ? (
                                                                <input
                                                                    type="number"
                                                                    value={aForm.punctualityBonus}
                                                                    onChange={e => updateAllowanceForm(emp.id!, "punctualityBonus", Number(e.target.value))}
                                                                    className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-bbc-primary"
                                                                />
                                                            ) : (
                                                                <p className="font-bold text-gray-900">Rp {aForm.punctualityBonus.toLocaleString("id-ID")}</p>
                                                            )}
                                                        </div>

                                                        {/* Revenue Bonus */}
                                                        <div className="bg-white rounded-lg p-3 border border-gray-200 col-span-full">
                                                            <div className="flex items-center justify-between mb-2">
                                                                <p className="text-xs text-gray-500 font-medium">Bonus Omset</p>
                                                                {isEditing && (
                                                                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={aForm.revenueBonus}
                                                                            onChange={e => updateAllowanceForm(emp.id!, "revenueBonus", e.target.checked)}
                                                                            className="w-3.5 h-3.5 accent-bbc-primary"
                                                                        />
                                                                        Aktifkan
                                                                    </label>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-3">
                                                                <div>
                                                                    <p className="text-xs text-gray-400 mb-0.5">Status</p>
                                                                    <p className={`font-bold text-sm ${aForm.revenueBonus ? "text-green-700" : "text-gray-400"}`}>
                                                                        {aForm.revenueBonus ? "Aktif" : "Tidak Aktif"}
                                                                    </p>
                                                                </div>
                                                                <div>
                                                                    <p className="text-xs text-gray-400 mb-0.5">Rate Omset</p>
                                                                    {isEditing ? (
                                                                        <div className="flex items-center gap-1">
                                                                            <input
                                                                                type="number"
                                                                                step="0.001"
                                                                                value={aForm.revenueBonusRate}
                                                                                onChange={e => updateAllowanceForm(emp.id!, "revenueBonusRate", Number(e.target.value))}
                                                                                className="w-24 border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:border-bbc-primary"
                                                                            />
                                                                            <span className="text-xs text-gray-500">({(aForm.revenueBonusRate * 100).toFixed(1)}%)</span>
                                                                        </div>
                                                                    ) : (
                                                                        <p className="font-bold text-sm text-gray-900">{(aForm.revenueBonusRate * 100).toFixed(1)}%</p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="text-center py-4 text-gray-400 text-sm">Loading tunjangan...</div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <EmployeeFormModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                initialData={selected}
                onSaved={fetchEmployees}
            />
        </div>
    );
}
