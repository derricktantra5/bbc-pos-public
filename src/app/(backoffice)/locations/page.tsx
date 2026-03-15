"use client";

import { useState, useEffect } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import LocationFormModal from "@/components/LocationFormModal";
import { Store, Warehouse , Search, Download } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function MasterLocationsPage() {
  const { showConfirm, showAlert } = useAlert();
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    const filteredData = locations.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);

  const fetchLocations = async () => {
    try {
      const res = await fetch("/api/locations");
      const data = await res.json();
      setLocations(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const handleDelete = async (id: string, name: string) => {
    const isConfirmed = await showConfirm(`Are you sure you want to delete ${name}? This will fail if there is stock mapped to it.`, { destructive: true });
    if (!isConfirmed) return;

    try {
      const res = await fetch(`/api/locations/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      fetchLocations();
    } catch (err) {
      showAlert("Failed to delete location. It may be linked to existing inventory or POs.", { type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Master Locations</h1>
          <p className="text-gray-600 mt-1">Manage Cafes and Warehouses (+ Geofencing coords)</p>
        </div>
        <button
          onClick={() => {
            setEditingItem(null);
            setIsModalOpen(true);
          }}
          className="bg-bbc-primary text-white px-4 py-2 rounded-lg shadow-md active:scale-95 transition-all duration-150 transition-colors font-medium flex items-center space-x-2"
        >
          <span>+ Add Location</span>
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
            onClick={() => downloadCSV(filteredData, "locations_export.csv")}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
        >
            <Download className="w-4 h-4" />
            Export CSV
        </button>
      </div>

      <div className="bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-white/50 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading locations...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/60 border-b border-gray-200/60 text-sm text-gray-600">
                <th className="px-6 py-4 font-semibold">Type</th>
                <th className="px-6 py-4 font-semibold">Name</th>
                <th className="px-6 py-4 font-semibold">Coordinates (Lat, Lng)</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/50">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                    No locations found.
                  </td>
                </tr>
              ) : (
                locations.map((item) => (
                  <tr key={item.id} className="hover:bg-white/60 transition-colors">
                    <td className="px-6 py-4">
                        {item.type === "CAFE" ? (
                            <span className="flex items-center gap-1.5 text-bbc-primary font-medium bg-bbc-primary/10 px-2 py-1 rounded w-max">
                                <Store className="w-4 h-4" /> Cafe
                            </span>
                        ) : (
                            <span className="flex items-center gap-1.5 text-purple-700 font-medium bg-purple-50 px-2 py-1 rounded w-max">
                                <Warehouse className="w-4 h-4" /> Warehouse
                            </span>
                        )}
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-800">{item.name}</td>
                    <td className="px-6 py-4 text-gray-500 font-mono text-xs">
                        {item.latitude ? `${item.latitude}, ${item.longitude}` : <span className="italic text-gray-300">Not set</span>}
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

      <LocationFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchLocations}
        initialData={editingItem}
      />
    </div>
  );
}
