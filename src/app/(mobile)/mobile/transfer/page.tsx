"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Save, Plus, Trash2, GitCompareArrows } from "lucide-react";
import Link from "next/link";
import { useAlert } from "@/components/ui/AlertContext";

export default function StockTransferPage() {
  const [locations, setLocations] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);

  const [fromLocationId, setFromLocationId] = useState("");
  const [toLocationId, setToLocationId] = useState("");
  const [items, setItems] = useState<any[]>([{ inventoryItemId: "", quantity: 1 }]);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"request" | "list">("list"); // toggle between view list & request
  const { showAlert, showConfirm } = useAlert();

  const fetchData = async () => {
    try {
      const [locRes, invRes, transRes] = await Promise.all([
        fetch("/api/locations"),
        fetch("/api/inventory"),
        fetch("/api/inventory/transfers")
      ]);
      if (locRes.ok) setLocations(await locRes.json());
      if (invRes.ok) setInventoryItems(await invRes.json());
      if (transRes.ok) setTransfers(await transRes.json());
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
    const storedLoc = localStorage.getItem("bbc_pos_location_id");
    if (storedLoc) {
      setToLocationId(storedLoc);
    }
  }, []);

  useEffect(() => {
    if (locations.length > 0) {
      const gudang = locations.find(l => l.name.toLowerCase().includes("gudang utama bbs"));
      const storedLoc = localStorage.getItem("bbc_pos_location_id");
      
      // Default to returning to Gudang Utama if requested by user feedback
      if (gudang && !toLocationId) {
        setToLocationId(gudang.id);
      }
      if (storedLoc && !fromLocationId) {
        setFromLocationId(storedLoc);
      }
    }
  }, [locations]);

  const handleSmartFill = async () => {
    if (!toLocationId) return showAlert("Please select a destination first to verify its stock.", { type: "error" });
    setIsLoading(true);
    try {
      const res = await fetch(`/api/inventory/low-stock?locationId=${toLocationId}`);
      if (!res.ok) throw new Error("Failed to fetch low stock");
      const data = await res.json();
      if (data.length === 0) {
         showAlert("All items are above buffer limit. No transfer needed.", { type: "success" });
      } else {
         const newItems = data.map((d: any) => ({
             inventoryItemId: d.inventoryItemId,
             quantity: Math.ceil(d.recommendedTransfer)
         }));
         setItems(newItems);
         showAlert(`Auto-filled ${data.length} items currently below buffer.`, { type: "success" });
      }
    } catch (err: unknown) {
      showAlert((err as Error).message, { type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddItem = () => {
    setItems([...items, { inventoryItemId: "", quantity: 1 }]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, val: string | number) => {
    const newItems = [...items];
    newItems[index][field] = val;
    setItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      if (fromLocationId === toLocationId) throw new Error("Source and Destination must be different.");

      const res = await fetch("/api/inventory/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromLocationId,
          toLocationId,
          items: items.map(i => ({ ...i, quantity: Number(i.quantity) })),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to request transfer");
      }

      showAlert("Transfer request submitted successfully!", { type: "success" });
      setMode("list");
      setFromLocationId("");
      setToLocationId("");
      setItems([{ inventoryItemId: "", quantity: 1 }]);
      fetchData();
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReceive = async (id: string) => {
    const confirmed = await showConfirm("Are you sure you have received these items? This will adjust the stock physically.", { destructive: false, title: "Receive Transfer" });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/inventory/transfers/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "RECEIVED" }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to receive transfer");
      }

      showAlert("Items received and stocks updated!", { type: "success" });
      fetchData();
    } catch (err: unknown) {
      const e = err as Error;
      showAlert(`Error: ${e.message}`, { type: "error" });
    }
  };

  return (
    <div className="flex flex-col h-full bg-white max-w-md mx-auto relative shadow-lg">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Stock Transfer</h1>
          <p className="text-xs opacity-80">Device 1 Mobile Features</p>
        </div>
      </header>

      <div className="flex bg-gray-100 p-2 shrink-0">
        <button
          onClick={() => setMode("list")}
          className={`flex-1 py-2 text-sm font-bold text-center rounded-lg transition-colors ${mode === 'list' ? 'bg-white shadow text-bbc-primary' : 'text-gray-500 hover:bg-gray-200'}`}
        >
          Transfer List
        </button>
        <button
          onClick={() => setMode("request")}
          className={`flex-1 py-2 text-sm font-bold text-center rounded-lg transition-colors ${mode === 'request' ? 'bg-white shadow text-bbc-primary' : 'text-gray-500 hover:bg-gray-200'}`}
        >
          New Request
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
        {mode === "request" ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && <div className="bg-red-100 text-red-700 p-3 rounded-lg text-sm">{error}</div>}

            <div className="bg-white p-4 rounded-xl border shadow-sm space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">From Location</label>
                <select required value={fromLocationId} onChange={(e) => setFromLocationId(e.target.value)} className="w-full border p-2 rounded-md bg-gray-50">
                  <option value="">Select source...</option>
                  {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
                </select>
              </div>
              <div className="flex justify-center text-gray-400">
                <GitCompareArrows className="w-6 h-6 rotate-90" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">To Location</label>
                <select required value={toLocationId} onChange={(e) => setToLocationId(e.target.value)} className="w-full border p-2 rounded-md bg-gray-50">
                  <option value="">Select destination...</option>
                  {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
                </select>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border shadow-sm">
              <div className="flex justify-between items-center mb-3">
                 <h3 className="font-bold text-gray-800 text-sm">Items to Transfer</h3>
                 <button type="button" onClick={handleSmartFill} disabled={isLoading} className="text-xs bg-blue-100 text-blue-700 font-bold px-3 py-1.5 rounded-lg hover:bg-blue-200 transition-colors">
                    + Auto-Fill Under Buffer
                 </button>
              </div>
              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div key={idx} className="flex flex-col gap-2 p-3 bg-gray-50 border rounded-lg">
                    <div className="flex justify-between">
                      <select required value={item.inventoryItemId} onChange={(e) => updateItem(idx, "inventoryItemId", e.target.value)} className="flex-1 border p-2 rounded-md text-sm bg-white">
                        <option value="">Select item...</option>
                        {inventoryItems.map(inv => <option key={inv.id} value={inv.id}>{inv.name}</option>)}
                      </select>
                      <button type="button" onClick={() => handleRemoveItem(idx)} disabled={items.length === 1} className="ml-2 text-red-500 p-2 disabled:opacity-50"><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <input type="number" min="0.1" step="0.1" required placeholder="Quantity" value={item.quantity} onChange={(e) => updateItem(idx, "quantity", e.target.value)} className="w-full border p-2 rounded-md text-sm bg-white" />
                  </div>
                ))}
                <button type="button" onClick={handleAddItem} className="w-full py-2 border-2 border-dashed border-gray-300 text-gray-600 font-medium rounded-lg text-sm flex justify-center items-center hover:bg-gray-50">
                  <Plus className="w-4 h-4 mr-1" /> Add Row
                </button>
              </div>
            </div>

            <button type="submit" disabled={isLoading} className="w-full bg-black text-white p-4 rounded-xl font-bold flex justify-center shadow-lg hover:bg-gray-800 disabled:opacity-50">
              {isLoading ? "Submitting..." : <><Save className="w-5 h-5 mr-2" /> Submit Request</>}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {transfers.length === 0 ? (
              <div className="text-center p-8 text-gray-400 text-sm">No transfer requests pending.</div>
            ) : (
              transfers.map(transfer => (
                <div key={transfer.id} className="bg-white border rounded-xl p-4 shadow-sm relative">
                  <div className="flex justify-between items-start mb-3">
                    <div className="text-sm">
                      <p className="font-bold text-gray-800">{transfer.fromLocation?.name} → {transfer.toLocation?.name}</p>
                      <p className="text-xs text-gray-500 mt-1">{new Date(transfer.createdAt).toLocaleDateString("id-ID")} • {transfer.items.length} items</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-bold ${transfer.status === 'RECEIVED' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                      {transfer.status}
                    </span>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-3 space-y-1 mb-3">
                    {transfer.items.map((item: any) => (
                      <div key={item.id} className="text-xs flex justify-between">
                        <span className="text-gray-600">{item.inventoryItem?.name}</span>
                        <span className="font-medium">{item.quantity} {item.inventoryItem?.unit}</span>
                      </div>
                    ))}
                  </div>

                  {transfer.status === "PENDING" && (
                    <button onClick={() => handleReceive(transfer.id)} className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded-lg text-sm transition-colors shadow-sm">
                      Mark as Received
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
