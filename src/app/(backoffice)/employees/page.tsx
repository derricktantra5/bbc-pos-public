"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, Edit2, Trash2, Users , Search, Download } from "lucide-react";
import EmployeeFormModal, { EmployeeFormData } from "@/components/EmployeeFormModal";
import { useAlert } from "@/components/ui/AlertContext";

export default function EmployeesPage() {
    const [employees, setEmployees] = useState<EmployeeFormData[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    const filteredData = employees.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selected, setSelected] = useState<EmployeeFormData | null>(null);
    const { showConfirm } = useAlert();

    const fetchEmployees = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/employees");
            const data = await res.json();
            setEmployees(data);
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    useEffect(() => { fetchEmployees(); }, []);

    const handleDelete = async (id: string | undefined) => {
        if (!id) return;
        const confirmed = await showConfirm("Delete this employee?", { destructive: true });
        if (!confirmed) return;
        await fetch(`/api/employees/${id}`, { method: "DELETE" });
        fetchEmployees();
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

      <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-gray-500 font-medium">Loading employees...</div>
                ) : employees.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <Users className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">No employees found</p>
                        <p className="text-sm mt-1">Click &quot;Add Employee&quot; to register staff members.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <th className="px-6 py-4 font-bold">Name</th>
                                    <th className="px-6 py-4 font-bold">Posisi</th>
                                    <th className="px-6 py-4 font-bold text-right">Base Salary</th>
                                    <th className="px-6 py-4 font-bold text-right">Kasbon Balance</th>
                                    <th className="px-6 py-4 text-center font-bold text-gray-400">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {filteredData.map((emp) => (
                                    <tr key={emp.id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4 font-bold text-gray-900">{emp.name}</td>
                                        <td className="px-6 py-4">
                                            {(emp as any).position === "HEADBAR" && <span className="px-2 py-0.5 bg-yellow-100 text-yellow-800 rounded-full text-xs font-bold">Headbar</span>}
                                            {(emp as any).position === "FULLTIME" && <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full text-xs font-bold">Full-time</span>}
                                            {(emp as any).position === "PARTTIME" && <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs font-bold">Part-time</span>}
                                        </td>
                                        <td className="px-6 py-4 text-right font-semibold text-gray-800">Rp {emp.baseSalary?.toLocaleString("id-ID") || 0}</td>
                                        <td className="px-6 py-4 text-right font-bold text-orange-600">
                                            {emp.kasbonBal && emp.kasbonBal > 0 ? `Rp ${emp.kasbonBal.toLocaleString("id-ID")}` : "-"}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-center gap-2 transition-opacity">
                                                <button onClick={() => { setSelected(emp); setIsModalOpen(true); }} className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors">
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => handleDelete(emp.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors">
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

            <EmployeeFormModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                initialData={selected}
                onSaved={fetchEmployees}
            />
        </div>
    );
}
