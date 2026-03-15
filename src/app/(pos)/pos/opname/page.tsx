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
    <div className="flex flex-col h-full bg-white w-full max-w-4xl mx-auto md:rounded-2xl md:my-6 md:h-[calc(100%-3rem)] md:border border-gray-200 relative shadow-xl overflow-hidden">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/pos" className="mr-4 p-1 hover:bg-white/20 rounded-full transition-colors">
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

            {items.map(item => (
              <div key={item.id} className="bg-white border rounded-xl p-3 shadow-sm flex flex-col gap-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-bold text-gray-800">{item.name}</span>
                  <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-md font-medium uppercase">{item.unit}</span>
                </div>
                
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex flex-col flex-1 gap-1">
                    <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded-lg border">
                      Sistem: <span className="font-bold">{item.stocks?.find((s: any) => s.locationId === locationId)?.quantity || 0}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleInputChange(item.id, String(item.stocks?.find((s: any) => s.locationId === locationId)?.quantity || 0))}
                      className="text-xs font-bold bg-green-100 hover:bg-green-200 text-green-700 py-1.5 rounded-lg border border-green-200 transition-colors"
                    >
                      &lt;Sesuai&gt;
                    </button>
                  </div>
                  <div className="flex-1 relative self-start mt-0.5">
                    <input 
                      type="number" 
                      min="0" 
                      step="0.01"
                      placeholder="Aktual Fisik"
                      value={opnameData[item.id] === undefined ? "" : opnameData[item.id]}
                      onChange={(e) => handleInputChange(item.id, e.target.value)}
                      className="w-full border-2 border-orange-200 focus:border-orange-500 p-2 rounded-lg text-sm pl-8 transition-colors"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-400 font-bold">=</span>
                  </div>
                </div>
              </div>
            ))}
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
