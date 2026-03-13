"use client";

import { useState, useEffect } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, CheckCircle, Clock, PackageSearch , Search, Download } from "lucide-react";
import PurchaseOrderFormModal from "@/components/PurchaseOrderFormModal";
import { useAlert } from "@/components/ui/AlertContext";

export default function PurchaseOrdersPage() {
  const [pos, setPos] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  
  const filteredData = pos.filter((item: any) => 
      Object.values(item).some(val => 
          val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  const { showAlert, showConfirm } = useAlert();

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [posRes, locRes, invRes] = await Promise.all([
        fetch("/api/purchase-orders"),
        fetch("/api/locations"), // Assuming we need this. I'll check if it exists, if not I'll create it.
        fetch("/api/inventory"),
      ]);
      if (posRes.ok) setPos(await posRes.json());
      if (locRes.ok) setLocations(await locRes.json());
      if (invRes.ok) setInventoryItems(await invRes.json());
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleReceivePO = async (id: string) => {
    const confirmed = await showConfirm("Are you sure you want to RECEIVE this PO? This will update inventory stock and recalculate Cost of Goods.", { destructive: false, title: "Receive PO" });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/purchase-orders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "COMPLETED" }),
      });

      if (!res.ok) {
        const error = await res.json();
        showAlert(`Error: ${error.error}`, { type: "error" });
        return;
      }

      showAlert("Purchase Order marked as COMPLETED. Inventory has been updated.", { type: "success" });
      fetchData();
    } catch (error) {
      console.error(error);
      showAlert("An unexpected error occurred.", { type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Purchase Orders (PO)</h1>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-black text-white px-4 py-2 rounded-md flex items-center gap-2 hover:bg-gray-800"
        >
          <Plus className="w-4 h-4" /> New PO
        </button>
      </div>

      
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-md p-4 rounded-xl shadow-sm border border-white/50">
        <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input 
                type="text" 
                placeholder="Search purchase orders..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
            />
        </div>
        <button 
            onClick={() => downloadCSV(filteredData, "purchase_orders_export.csv")}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
        >
            <Download className="w-4 h-4" />
            Export CSV
        </button>
      </div>

      <div className="bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-white/50 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">Loading data...</div>
        ) : pos.length === 0 ? (
          <div className="p-12 pl-4 text-center flex flex-col justify-center items-center text-gray-500">
            <PackageSearch className="w-12 h-12 mb-4 text-gray-300" />
            <p>No purchase orders found.</p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr className="bg-white/60 border-b border-gray-200/60 text-sm text-gray-600">
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date & ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Supplier</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Storage</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredData.map((po: any) => (
                <tr key={po.id} className="hover:bg-white/60 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {new Date(po.createdAt).toLocaleDateString("id-ID")}
                    </div>
                    <div className="text-xs text-gray-500">
                      {po.id.split("-")[0]}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{po.supplier}</div>
                    <div className="text-xs text-gray-500">{po.items?.length || 0} items</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {po.location?.name || "-"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    Rp {po.totalAmount.toLocaleString("id-ID")}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${po.status === 'COMPLETED' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {po.status === 'COMPLETED' ? <CheckCircle className="w-3 h-3 mr-1 self-center" /> : <Clock className="w-3 h-3 mr-1 self-center" />}
                      {po.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    {po.status === "PENDING" && (
                      <button
                        onClick={() => handleReceivePO(po.id)}
                        className="text-bbc-primary hover:text-blue-900 bg-bbc-primary/10 px-3 py-1 rounded"
                      >
                        Receive
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <PurchaseOrderFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false);
          fetchData();
        }}
        locations={locations}
        inventoryItems={inventoryItems}
      />
    </div>
  );
}
