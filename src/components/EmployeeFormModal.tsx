"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export interface EmployeeFormData {
    id?: string;
    name: string;
    baseSalary: number;
    pin?: string;
    kasbonBal?: number;
    wageType?: string;
    shiftRate?: number;
    tunjangan?: number;
    position?: string;
    defaultDays?: string;
    allowance?: {
        mealPerShift?: number;
        mealLongShiftX2?: boolean;
        transportMonthly?: number;
        revenueBonus?: boolean;
        revenueBonusRate?: number;
        punctualityBonus?: number;
    };
}

interface EmployeeFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSaved: () => void;
    initialData?: EmployeeFormData | null;
}

export default function EmployeeFormModal({ isOpen, onClose, onSaved, initialData }: EmployeeFormModalProps) {
    const [formData, setFormData] = useState<EmployeeFormData>({
        name: "",
        baseSalary: 0,
        pin: "1234",
        wageType: "PER_MONTH",
        shiftRate: 0,
        tunjangan: 0,
        position: "FULLTIME",
    });
    const [loading, setLoading] = useState(false);
    const { showAlert } = useAlert();

    useEffect(() => {
        if (initialData) {
            setFormData({ wageType: "PER_MONTH", shiftRate: 0, tunjangan: 0, position: "FULLTIME", ...initialData });
        } else {
            setFormData({ name: "", baseSalary: 0, pin: "1234", wageType: "PER_MONTH", shiftRate: 0, tunjangan: 0, position: "FULLTIME" });
        }
    }, [initialData, isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        const numericFields = ["baseSalary", "shiftRate", "tunjangan"];
        setFormData(prev => ({
            ...prev,
            [name]: numericFields.includes(name) ? Number(value) : value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const url = formData.id ? `/api/employees/${formData.id}` : "/api/employees";
            const method = formData.id ? "PUT" : "POST";

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });

            if (!res.ok) throw new Error("Failed to save employee");

            onSaved();
            onClose();
        } catch (error) {
            console.error(error);
            showAlert("Error saving employee", { type: "error", title: "Error" });
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white bg-texture-light rounded-xl shadow-lg border border-gray-300 w-full max-w-md p-6">
                <div className="flex justify-between items-center mb-6 border-b border-gray-200 pb-4">
                    <h2 className="font-open-sauce font-bold text-xl text-bbc-primary">
                        {formData.id ? "Edit Employee" : "Add New Employee"}
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Employee Name</label>
                        <input required type="text" name="name" value={formData.name} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Posisi</label>
                            <select name="position" value={formData.position || "FULLTIME"} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary bg-white">
                                <option value="HEADBAR">Head Bar</option>
                                <option value="FULLTIME">Full-Time</option>
                                <option value="PARTTIME">Part-Time</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Tipe Gaji</label>
                            <select name="wageType" value={formData.wageType || "PER_MONTH"} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary bg-white">
                                <option value="PER_MONTH">Per Bulan</option>
                                <option value="PER_SHIFT">Per Shift</option>
                            </select>
                        </div>
                    </div>

                    {formData.wageType === "PER_MONTH" ? (
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Gaji Pokok / Bulan (Rp)</label>
                            <input required type="number" name="baseSalary" value={formData.baseSalary || ""} onChange={handleChange} min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                        </div>
                    ) : (
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Rate per Shift (Rp)</label>
                            <input required type="number" name="shiftRate" value={formData.shiftRate || ""} onChange={handleChange} min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                            <input type="hidden" name="baseSalary" value={formData.baseSalary || 0} readOnly />
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Tunjangan Tetap / Bulan (Rp)</label>
                        <input type="number" name="tunjangan" value={formData.tunjangan || ""} onChange={handleChange} min="0" placeholder="0 jika tidak ada" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Employee PIN (4-Digits)</label>
                        <input required type="text" maxLength={4} minLength={4} pattern="\d{4}" name="pin" value={formData.pin || ""} onChange={handleChange} placeholder="e.g. 1234" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>

                    {formData.id && (
                        <div className="bg-orange-50 p-3 rounded-lg border border-orange-100 flex justify-between items-center">
                            <span className="text-sm text-orange-800 font-medium">Kasbon Balance</span>
                            <span className="font-bold text-orange-900">Rp {(formData.kasbonBal || 0).toLocaleString("id-ID")}</span>
                            {/* Note: Kasbon is not editable here directly */}
                        </div>
                    )}

                    <div className="pt-4 flex justify-end gap-3 border-t border-gray-200 mt-6">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg font-bold shadow-sm hover:bg-gray-50 active:scale-95 transition-all duration-150">
                            Cancel
                        </button>
                        <button type="submit" disabled={loading} className="px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50">
                            {loading ? "Saving..." : "Save Employee"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
