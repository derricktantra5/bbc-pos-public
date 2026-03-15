"use client";

import { useState, useEffect } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import ModifierFormModal from "@/components/ModifierFormModal";
import { SlidersHorizontal , Search, Download } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function ModifiersPage() {
  const { showConfirm, showAlert } = useAlert();
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    const filteredData = modifiers.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);

  const fetchModifiers = async () => {
    try {
      const res = await fetch("/api/modifiers");
      const data = await res.json();
      setModifiers(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModifiers();
  }, []);

  const handleDelete = async (id: string, name: string) => {
    const isConfirmed = await showConfirm(`Are you sure you want to delete modifier: ${name}?`, { destructive: true });
    if (!isConfirmed) return;

    try {
      const res = await fetch(`/api/modifiers/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      fetchModifiers();
    } catch (err) {
      showAlert("Failed to delete modifier", { type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Product Modifiers</h1>
          <p className="text-gray-600 mt-1">Dynamic addons like Sugar Level, Ice, Extra Shots</p>
        </div>
        <button
          onClick={() => {
            setEditingItem(null);
            setIsModalOpen(true);
          }}
          className="bg-bbc-primary text-white px-4 py-2 rounded-lg shadow-md active:scale-95 transition-all duration-150 transition-colors font-medium flex items-center gap-2"
        >
          <span>+ Add Modifier</span>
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
            onClick={() => downloadCSV(filteredData, "modifiers_export.csv")}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
        >
            <Download className="w-4 h-4" />
            Export CSV
        </button>
      </div>

      <div className="bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-white/50 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/60 border-b border-gray-200/60 text-sm text-gray-600">
                <th className="px-6 py-4 font-semibold">Modifier Group</th>
                <th className="px-6 py-4 font-semibold">Options configured</th>
                <th className="px-6 py-4 font-semibold">Price Impact</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/50">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                    No modifiers found. Create some to add customization to products.
                  </td>
                </tr>
              ) : (
                modifiers.map((item: any) => {
                  let parsed: any[] = [];
                  if (Array.isArray(item.options)) {
                    parsed = item.options.map((o: any) => o.name);
                  } else if (typeof item.options === 'string') {
                    try { parsed = JSON.parse(item.options); } catch (e) {}
                  }

                  return (
                    <tr key={item.id} className="hover:bg-white/60 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-800">
                        <div className="flex items-center gap-2">
                            <SlidersHorizontal className="w-4 h-4 text-gray-400" />
                            {item.name}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        <div className="flex flex-wrap gap-1">
                            {parsed.map((opt: string, i: number) => (
                                <span key={i} className="px-2 py-0.5 bg-gray-100 border border-gray-200 rounded text-xs">
                                    {opt}
                                </span>
                            ))}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {(() => {
                            if (Array.isArray(item.options)) {
                                const maxPrice = Math.max(0, ...item.options.map((o: any) => o.priceDelta || 0));
                                if (maxPrice > 0) {
                                    return <span className="text-green-600 font-medium">Up to + Rp {maxPrice.toLocaleString()}</span>;
                                }
                            }
                            return <span className="text-gray-400">Fixed</span>;
                        })()}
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
                  )
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      <ModifierFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchModifiers}
        initialData={editingItem}
      />
    </div>
  );
}
