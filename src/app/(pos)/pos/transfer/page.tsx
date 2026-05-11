"use client";

import { useState, useEffect } from "react";
import { Save, Plus, Trash2, GitCompareArrows } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import PosPageHeader from "@/components/pos/PosPageHeader";

export default function StockTransferPage() {
  const [locations, setLocations] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);

  const [fromLocationId, setFromLocationId] = useState("");
  const [toLocationId, setToLocationId] = useState("");
  const [backdate, setBackdate] = useState("");
  const [items, setItems] = useState<any[]>([{ inventoryItemId: "", quantity: 1 }]);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"request" | "list">("request");
  const { showAlert, showConfirm } = useAlert();
  const [autoFillTriggered, setAutoFillTriggered] = useState(false);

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
    
    // Parse URL parameters for automatic pass-through from Opname
    const query = new URLSearchParams(window.location.search);
    const fromLoc = query.get("from");
    const toLoc = query.get("to");

    if (fromLoc) setFromLocationId(fromLoc);
    if (toLoc) {
        setToLocationId(toLoc);
    } else {
        const storedLoc = localStorage.getItem("bbc_pos_location_id");
        if (storedLoc) setToLocationId(storedLoc);
    }
  }, []);

  // Trigger autofill if coming from Opname (refillBuffer=true)
  useEffect(() => {
      if (!autoFillTriggered && toLocationId && inventoryItems.length > 0) {
          const query = new URLSearchParams(window.location.search);
          if (query.get("refillBuffer") === "true") {
              setAutoFillTriggered(true);
              handleSmartFill(toLocationId);
              // clean up URL to avoid re-triggering on refresh
              window.history.replaceState({}, document.title, window.location.pathname);
          }
      }
  // eslint-disable-next-exhaustive-deps
  }, [toLocationId, inventoryItems, autoFillTriggered]);

  const handleSmartFill = async (locOverride?: string) => {
    const locId = locOverride || toLocationId;
    if (!locId) return showAlert("Please select a destination first to verify its stock.", { type: "error" });
    setIsLoading(true);
    try {
      const res = await fetch(`/api/inventory/low-stock?locationId=${locId}`);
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

  const handleAddItem = () => setItems([...items, { inventoryItemId: "", quantity: 1 }]);
  const handleRemoveItem = (index: number) => setItems(items.filter((_, i) => i !== index));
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
          date: backdate ? new Date(backdate).toISOString() : undefined,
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
      setBackdate("");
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
        body: JSON.stringify({}),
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
    <div className="flex flex-col h-full bg-gray-50">
      <PosPageHeader
        title="Stock Transfer"
        subtitle="Memindahkan Stok Antar Lokasi"
      />

      <div className="flex bg-white p-3 shrink-0 border-b border-gray-200">
        <button
          onClick={() => setMode("request")}
          className={`flex-1 py-3 text-sm font-bold text-center rounded-xl transition-all ${mode === "request" ? "bg-bbc-primary text-white shadow-md mx-1" : "text-gray-500 hover:bg-gray-100 mx-1"}`}
        >
          New Request
        </button>
        <button
          onClick={() => setMode("list")}
          className={`flex-1 py-3 text-sm font-bold text-center rounded-xl transition-all ${mode === "list" ? "bg-bbc-primary text-white shadow-md mx-1" : "text-gray-500 hover:bg-gray-100 mx-1"}`}
        >
          Transfer List
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 flex flex-col w-full max-w-none">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm font-bold shadow-sm md:w-full lg:mb-6">{error}</div>}
        
        {mode === "request" ? (
          <form onSubmit={handleSubmit} className="flex flex-col lg:flex-row gap-6 lg:gap-8 w-full">
            
            {/* LEFT PANE - Routing details */}
            <div className="w-full lg:w-[400px] flex-shrink-0 space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm flex flex-col gap-6">
                  <div className="flex flex-col gap-2 relative">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest">From Location (Sumber)</label>
                    <select required value={fromLocationId} onChange={(e) => setFromLocationId(e.target.value)} className="w-full border-2 border-gray-200 p-3.5 rounded-xl bg-gray-50 focus:bg-white focus:border-bbc-primary transition-colors font-medium outline-none text-gray-800 appearance-none">
                      <option value="">-- Pilih Sumber --</option>
                      {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
                    </select>
                  </div>
                  
                  <div className="flex justify-center -my-2 z-10">
                    <div className="bg-blue-50 p-3 rounded-full border border-blue-100 shadow-sm text-bbc-primary">
                        <GitCompareArrows className="w-6 h-6 rotate-90" />
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-2 relative">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest">To Location (Tujuan)</label>
                    <select required value={toLocationId} onChange={(e) => setToLocationId(e.target.value)} className="w-full border-2 border-gray-200 p-3.5 rounded-xl bg-gray-50 focus:bg-white focus:border-bbc-primary transition-colors font-medium outline-none text-gray-800 appearance-none">
                      <option value="">-- Pilih Tujuan --</option>
                      {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
                    </select>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-amber-100">
                    <label className="block text-xs font-bold text-amber-700 uppercase tracking-widest">Tanggal Transfer (opsional)</label>
                    <input type="datetime-local" value={backdate} onChange={(e) => setBackdate(e.target.value)}
                      className="w-full border-2 border-amber-200 p-3.5 rounded-xl bg-amber-50 focus:bg-white focus:border-amber-400 transition-colors font-medium outline-none text-gray-800" />
                    <p className="text-[11px] text-amber-700">Kosongkan untuk pakai waktu sekarang. Isi kalau transfer udah jalan lebih dulu tapi lupa input — supaya opname yg akan datang gak baca sebagai shrinkage/gain.</p>
                  </div>
                </div>

                <div className="hidden lg:block pt-4">
                    <button type="submit" disabled={isLoading} className="w-full bg-black text-white p-5 rounded-2xl font-black shadow-lg hover:bg-gray-800 disabled:opacity-50 text-xl tracking-widest uppercase active:scale-95 transition-all flex items-center justify-center">
                        {isLoading ? "Submitting..." : <><Save className="w-6 h-6 mr-3" /> Commit</>}
                    </button>
                </div>
            </div>

            {/* RIGHT PANE - Transfer Items */}
            <div className="flex-1 bg-white p-5 md:p-8 rounded-3xl border border-gray-200 shadow-sm relative overflow-hidden flex flex-col">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b border-gray-100 pb-5">
                 <h3 className="font-black text-gray-800 text-xl flex items-center gap-3">
                     Transfer Items Schedule
                     <span className="text-xs font-bold bg-blue-100 text-bbc-primary px-2.5 py-1rounded border border-blue-200">{items.length} records</span>
                 </h3>
                 <button type="button" onClick={() => handleSmartFill()} disabled={isLoading} className="text-sm bg-gray-50 text-gray-700 border-2 border-gray-200 border-dashed font-bold px-5 py-2.5 rounded-xl hover:bg-bbc-primary hover:text-white hover:border-bbc-primary hover:border-solid transition-all w-full md:w-auto active:scale-95">
                    + Auto-Fill Under Buffer
                 </button>
              </div>
              <div className="space-y-4 overflow-y-auto flex-1 pb-10">
                {items.map((item, idx) => (
                  <div key={idx} className="flex flex-col md:flex-row gap-4 p-5 bg-gray-50/50 border border-gray-200 rounded-2xl hover:border-bbc-primary/30 transition-colors">
                    <div className="flex-1 relative">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider absolute -top-2.5 left-3 bg-white px-1 z-10">Item Name</label>
                      <select required value={item.inventoryItemId} onChange={(e) => updateItem(idx, "inventoryItemId", e.target.value)} className="w-full border-2 border-gray-200 p-4 rounded-xl bg-white focus:border-bbc-primary outline-none font-bold text-gray-800 relative z-0">
                        <option value="">-- Dropdown Pilih --</option>
                        {inventoryItems.map(inv => <option key={inv.id} value={inv.id}>{inv.name}</option>)}
                      </select>
                    </div>
                    <div className="w-full md:w-48 relative flex shrink-0">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider absolute -top-2.5 left-3 bg-white px-1 z-10">Transfer Qty</label>
                        <input type="number" min="0.1" step="0.1" required placeholder="0.0" value={item.quantity} onChange={(e) => updateItem(idx, "quantity", e.target.value)} className="w-full border-2 border-gray-200 border-r-0 p-4 rounded-l-xl bg-white focus:border-bbc-primary outline-none font-black text-xl text-center relative z-0" />
                        <span className="bg-gray-100 border-2 border-gray-200 border-l-0 text-gray-500 font-bold px-4 rounded-r-xl flex items-center justify-center text-xs uppercase w-20">
                            {item.inventoryItemId ? (inventoryItems.find(i=>i.id===item.inventoryItemId) as any)?.purchaseUnit ?? inventoryItems.find(i=>i.id===item.inventoryItemId)?.unit ?? "-" : "-"}
                        </span>
                    </div>
                    <div className="flex items-center shrink-0">
                        <button type="button" onClick={() => handleRemoveItem(idx)} disabled={items.length === 1} className="w-full md:w-auto h-full px-5 text-red-500 flex justify-center items-center bg-white border border-transparent rounded-xl hover:bg-red-50 hover:border-red-200 disabled:opacity-30 transition-colors">
                            <Trash2 className="w-5 h-5" />
                        </button>
                    </div>
                  </div>
                ))}
                
                <div className="pt-4">
                    <button type="button" onClick={handleAddItem} className="w-full py-5 border-2 border-dashed border-gray-300 text-gray-400 font-bold rounded-2xl text-sm flex justify-center items-center hover:bg-white hover:border-bbc-primary hover:text-bbc-primary transition-all shadow-sm">
                    <Plus className="w-6 h-6 mr-2" /> Add Next Empty Row
                    </button>
                </div>
              </div>

               {/* Mobile button */}
               <div className="lg:hidden mt-6">
                    <button type="submit" disabled={isLoading} className="w-full bg-black text-white p-5 rounded-2xl font-black shadow-lg hover:bg-gray-800 disabled:opacity-50 text-xl tracking-widest uppercase active:scale-95 transition-all flex items-center justify-center">
                        {isLoading ? "Submitting..." : <><Save className="w-6 h-6 mr-3" /> Commit</>}
                    </button>
                </div>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 w-full item-start">
            {transfers.length === 0 ? (
              <div className="col-span-full text-center p-16 text-gray-400 bg-white rounded-3xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center w-full max-w-lg mx-auto mt-10">
                  <GitCompareArrows className="w-16 h-16 mb-4 text-gray-300 mx-auto" />
                  <p className="font-bold text-xl">Tidak ada riwayat transfer.</p>
                  <p className="font-medium text-sm mt-2 opacity-60">Log transfer dari seluruh lokasi akan tampil di sini.</p>
              </div>
            ) : (
              transfers.map(transfer => (
                <div key={transfer.id} className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm relative flex flex-col hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-5 border-b border-gray-100 pb-4">
                    <div>
                      <h4 className="font-black text-gray-900 text-lg leading-tight mb-2">{transfer.fromLocation?.name} <span className="text-gray-300 px-1">→</span> {transfer.toLocation?.name}</h4>
                      <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">{new Date(transfer.createdAt).toLocaleString("id-ID")} • {transfer.items.length} items</p>
                    </div>
                    <span className={`text-[9px] px-3 py-1.5 rounded-full font-black uppercase tracking-widest shrink-0 ${
                      transfer.status === "RECEIVED" 
                        ? "bg-green-100 text-green-700" 
                        : transfer.status === "IN_TRANSIT"
                        ? "bg-amber-100 text-amber-700 animate-pulse border border-amber-200"
                        : "bg-gray-100 text-gray-500 border border-gray-200"
                    }`}>
                      {transfer.status === "IN_TRANSIT" ? "In Transit" : transfer.status}
                    </span>
                  </div>

                  <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 space-y-3 flex-1 overflow-y-auto max-h-[300px]">
                    {transfer.items.map((item: any) => (
                      <div key={item.id} className="text-sm flex justify-between items-center border-b border-gray-100/50 last:border-0 pb-2 last:pb-0">
                        <span className="text-gray-700 font-bold">{item.inventoryItem?.name}</span>
                        <span className="font-black text-gray-900 bg-white px-2 py-1 rounded-md shadow-sm border border-gray-200 border-b-2">{item.quantity} <span className="text-[10px] text-gray-500">{item.inventoryItem?.purchaseUnit ?? item.inventoryItem?.unit}</span></span>
                      </div>
                    ))}
                  </div>

                  {transfer.status === "IN_TRANSIT" && (
                    <button onClick={() => handleReceive(transfer.id)} className="w-full mt-5 bg-bbc-primary hover:bg-blue-600 text-white font-black py-4 rounded-xl text-sm transition-colors shadow-lg shadow-blue-500/30 active:scale-95 border-b-4 border-blue-800 uppercase tracking-widest">
                      ✓ Receive Stock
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
