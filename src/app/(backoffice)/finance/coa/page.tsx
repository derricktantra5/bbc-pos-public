"use client";

import { useState, useEffect } from "react";
import { Search, Download } from "lucide-react";
import { downloadCSV } from "@/lib/exportCsv";
import CoaFormModal from "@/components/CoaFormModal";
import { useAlert } from "@/components/ui/AlertContext";

const LEDGER_COLORS: Record<string, string> = {
  OPERATIONAL: "bg-blue-100 text-blue-800",
  MARKETING: "bg-purple-100 text-purple-800",
  HR: "bg-orange-100 text-orange-800",
  ASSET: "bg-teal-100 text-teal-800"
};

export default function CoaPage() {
  const { showConfirm, showAlert } = useAlert();
  const [coaList, setCoaList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    const filteredData = coaList.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);

  const fetchCoa = async () => {
    try {
      const res = await fetch("/api/coa");
      const data = await res.json();
      setCoaList(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoa();
  }, []);

  const handleDelete = async (id: string, name: string) => {
    const isConfirmed = await showConfirm(`Are you sure you want to delete account ${name}?`, { destructive: true });
    if (!isConfirmed) return;

    try {
      const res = await fetch(`/api/coa/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      fetchCoa();
    } catch (err) {
      showAlert("Failed to delete account. It might be used in expenses.", { type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Chart of Accounts</h1>
          <p className="text-gray-600 mt-1">Manage standard accounts for Opex & Asset tracking</p>
        </div>
        <button
          onClick={() => {
            setEditingItem(null);
            setIsModalOpen(true);
          }}
          className="bg-bbc-primary text-white px-4 py-2 rounded-lg shadow-md active:scale-95 transition-all duration-150 transition-colors font-medium flex items-center space-x-2"
        >
          <span>+ Add Account</span>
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
            onClick={() => downloadCSV(filteredData, "coaList_export.csv")}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
        >
            <Download className="w-4 h-4" />
            Export CSV
        </button>
      </div>

      <div className="bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-white/50 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading accounts...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/60 border-b border-gray-200/60 text-sm text-gray-600">
                <th className="px-6 py-4 font-semibold">Code</th>
                <th className="px-6 py-4 font-semibold">Account Name</th>
                <th className="px-6 py-4 font-semibold">Group</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/50">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    No accounts found. Add one to get started.
                  </td>
                </tr>
              ) : (
                coaList.map((item) => (
                  <tr key={item.id} className="hover:bg-white/60 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-800">{item.code}</td>
                    <td className="px-6 py-4 text-gray-600">{item.name}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${LEDGER_COLORS[item.ledgerGroup] || "bg-gray-100 text-gray-800"}`}>
                        {item.ledgerGroup}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {item.isActive ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-3">
                      <button
                        onClick={() => {
                          setEditingItem(item);
                          setIsModalOpen(true);
                        }}
                        className="text-bbc-primary hover:text-bbc-primary/80 font-medium"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(item.id, item.name)}
                        className="text-red-600 hover:text-red-800 font-medium"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      <CoaFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchCoa}
        initialData={editingItem}
      />
    </div>
  );
}
