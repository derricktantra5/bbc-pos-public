"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, Edit2, Trash2, Award , Search, Download } from "lucide-react";
import MemberFormModal, { MemberFormData } from "@/components/MemberFormModal";
import { useAlert } from "@/components/ui/AlertContext";

export default function MembersPage() {
    const [members, setMembers] = useState<MemberFormData[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    const filteredData = members.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selected, setSelected] = useState<MemberFormData | null>(null);
    const { showConfirm } = useAlert();

    const fetchMembers = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/members");
            const data = await res.json();
            setMembers(data);
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    useEffect(() => { fetchMembers(); }, []);

    const handleDelete = async (id: string | undefined) => {
        if (!id) return;
        const confirmed = await showConfirm("Delete this member? Loyalty data will be lost.", { destructive: true });
        if (!confirmed) return;
        await fetch(`/api/members/${id}`, { method: "DELETE" });
        fetchMembers();
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Members & Loyalty</h1>
                    <p className="text-gray-600 mt-1">Manage customer membership and cup points.</p>
                </div>
                <button onClick={() => { setSelected(null); setIsModalOpen(true); }} className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150">
                    <Plus className="w-5 h-5" /> Add Member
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
            onClick={() => downloadCSV(filteredData, "members_export.csv")}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
        >
            <Download className="w-4 h-4" />
            Export CSV
        </button>
      </div>

      <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden mt-6">
                {loading ? (
                    <div className="p-8 text-center text-gray-500 font-medium">Loading members...</div>
                ) : members.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <Award className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">No members found</p>
                        <p className="text-sm mt-1">Click &quot;Add Member&quot; to register your first customer.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <th className="px-6 py-4 font-bold">Name</th>
                                    <th className="px-6 py-4 font-bold">Phone Number</th>
                                    <th className="px-6 py-4 font-bold text-center">Cup Count</th>
                                    <th className="px-6 py-4 text-center font-bold text-gray-400">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {filteredData.map((member) => (
                                    <tr key={member.id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4 font-bold text-gray-900">{member.name}</td>
                                        <td className="px-6 py-4 text-sm font-medium text-gray-600">{member.phone}</td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="inline-block px-3 py-1 bg-bbc-primary/10 border border-bbc-primary/20 text-bbc-primary font-bold rounded-full text-xs">
                                                {member.cupCount || 0} Cups
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => { setSelected(member); setIsModalOpen(true); }} className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors">
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => handleDelete(member.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors">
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

            <MemberFormModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                initialData={selected}
                onSaved={fetchMembers}
            />
        </div>
    );
}
