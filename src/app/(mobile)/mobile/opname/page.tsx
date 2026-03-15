"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Save, ShieldAlert, CheckCircle } from "lucide-react";
import Link from "next/link";

export default function StockOpnamePage() {
  const [locations, setLocations] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]); // To hold all items mapped with current stocks
  const [locationId, setLocationId] = useState("");
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Form state
  const [opnameData, setOpnameData] = useState<Record<string, number | "">>({});

  useEffect(() => {
    async function fetchLocations() {
      try {
        const res = await fetch("/api/locations");
        if (res.ok) setLocations(await res.json());
      } catch (err) {
        console.error(err);
      }
    }
    fetchLocations();
  }, []);

  // When location changes, fetch stocks to build the checklist
  useEffect(() => {
    if (!locationId) {
      setItems([]);
      setOpnameData({});
      return;
    }

    async function fetchStocksForLocation() {
      try {
        // Here we ideally need an API that gets InventoryItems + Stocks for a specific location.
        // Let's just fetch all inventory items and match. In a real scenario, an optimized endpoint is better.
        // I will use /api/inventory.
        const res = await fetch("/api/inventory");
        if (!res.ok) return;
        const allItems = await res.json();
        setItems(allItems);

        // Pre-fill opnameData with their current system stock for convenience, or leave empty.
        // We will leave them empty so the user is forced to input.
        const initialData: Record<string, number | ""> = {};
        allItems.forEach((i: any) => {
          initialData[i.id] = ""; // empty initially
        });
        setOpnameData(initialData);

      } catch (err) {
         console.error(err);
      }
    }

    fetchStocksForLocation();
  }, [locationId]);

  const handleInputChange = (itemId: string, val: string) => {
    setOpnameData(prev => ({
      ...prev,
      [itemId]: val === "" ? "" : Number(val)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess(false);

    try {
      if (!locationId) throw new Error("Silakan pilih lokasi terlebih dahulu.");
      
      // Filter out items that were not filled
      const itemsToSubmit = Object.keys(opnameData)
        .filter(id => opnameData[id] !== "")
        .map(id => ({
          inventoryItemId: id,
          physicalQty: opnameData[id] as number
        }));

      if (itemsToSubmit.length === 0) throw new Error("Anda belum mengisi stok fisik apa pun.");

      const res = await fetch("/api/inventory/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId,
          items: itemsToSubmit,
        }),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Gagal menyimpan stock opname");
      }

      setSuccess(true);
      // Reset form
      const resetData: Record<string, ""> = {};
      items.forEach(i => resetData[i.id] = "");
      setOpnameData(resetData);

      setTimeout(() => setSuccess(false), 3000);
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white max-w-md mx-auto relative shadow-lg">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Stock Opname</h1>
          <p className="text-xs opacity-80">Sinkronisasi Fisik & Sistem</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 bg-gray-50 flex flex-col">
        {error && <div className="bg-red-100 text-red-700 p-3 rounded-lg text-sm mb-4">{error}</div>}
        {success && (
          <div className="bg-green-100 border border-green-300 text-green-700 p-4 rounded-xl text-sm mb-4 flex items-center shadow-sm">
            <CheckCircle className="w-5 h-5 mr-2" /> Data Stock Opname berhasil disimpan!
          </div>
        )}

        <div className="bg-white p-4 rounded-xl border shadow-sm mb-4 shrink-0">
          <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">Pilih Lokasi Audit</label>
          <select 
            value={locationId} 
            onChange={(e) => setLocationId(e.target.value)} 
            className="w-full border p-3 rounded-lg bg-gray-50 focus:bg-white transition-colors"
          >
            <option value="">-- Pilih Lokasi --</option>
            {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
          </select>
        </div>

        {locationId && items.length > 0 && (
          <form id="opnameForm" onSubmit={handleSubmit} className="space-y-3 flex-1 pb-20">
            <div className="flex items-center gap-2 p-3 bg-blue-50 text-blue-800 rounded-lg text-sm font-medium mb-2 border border-blue-200">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <p>Kosongkan barang yang tidak ingin diubah jumlahnya.</p>
            </div>

            {items.map(item => {
              const sysQty = item.stocks?.find((s: any) => s.locationId === locationId)?.quantity || 0;
              return (
                <div key={item.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm hover:border-bbc-primary/50 transition-colors">
                  <div className="p-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                    <span className="font-bold text-gray-900 text-sm truncate pr-2">{item.name}</span>
                    <span className="text-[10px] px-2 py-0.5 bg-gray-200 text-gray-700 rounded text-center shrink-0 uppercase tracking-widest font-bold">{item.unit}</span>
                  </div>
                  
                  <div className="p-3 flex items-center gap-3">
                    <div className="flex-1 flex flex-col items-center p-2 bg-gray-50 rounded-lg border border-gray-100 gap-2">
                      <div className="text-[10px] text-gray-500 uppercase tracking-wide font-bold">Sistem</div>
                      <div className="font-mono text-lg font-bold text-gray-800">{sysQty}</div>
                      <button
                        type="button"
                        onClick={() => handleInputChange(item.id, String(sysQty))}
                        className="w-full text-[10px] font-bold bg-green-100 hover:bg-green-200 text-green-700 py-1.5 rounded transition-colors"
                      >SESUAI</button>
                    </div>
                    
                    <div className="flex-none flex items-center text-gray-300">
                      <span className="text-xl font-bold">=</span>
                    </div>

                    <div className="flex-1 flex flex-col items-center">
                      <div className="text-[10px] text-bbc-primary uppercase tracking-wide font-bold mb-2">Fisik (Aktual)</div>
                      <input 
                        type="number" 
                        min="0" 
                        step="0.01"
                        placeholder="Qty"
                        value={opnameData[item.id] === undefined ? "" : opnameData[item.id]}
                        onChange={(e) => handleInputChange(item.id, e.target.value)}
                        className="w-full border-2 border-gray-200 focus:border-bbc-primary bg-white p-3 rounded-lg text-center font-mono font-bold text-lg text-bbc-primary transition-colors outline-none shadow-inner"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </form>
        )}

        {locationId && items.length === 0 && (
          <div className="text-center p-8 text-gray-400 mt-10">Data tidak ditemukan.</div>
        )}
      </div>

      {locationId && (
        <div className="p-4 bg-white border-t shrink-0 shadow-[0_-10px_15px_-3px_rgba(0,0,0,0.1)]">
          <button 
            type="submit" 
            form="opnameForm" 
            disabled={isLoading} 
            className="w-full bg-black text-white p-4 rounded-xl font-bold flex justify-center items-center shadow-lg hover:bg-gray-800 disabled:opacity-50 active:scale-95 transition-transform"
          >
            {isLoading ? "Menyimpan..." : <><Save className="w-5 h-5 mr-2" /> Submit Opname</>}
          </button>
        </div>
      )}
    </div>
  );
}
