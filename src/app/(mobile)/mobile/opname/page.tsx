"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Save, ShieldAlert, CheckSquare, Square } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAlert } from "@/components/ui/AlertContext";

export default function StockOpnamePage() {
  const router = useRouter();
  const { showAlert } = useAlert();

  const [locations, setLocations] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [locationId, setLocationId] = useState("");
  const [opnameData, setOpnameData] = useState<Record<string, number | "">>({});

  const [isLoading, setIsLoading] = useState(false);

  const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  useEffect(() => {
    fetch("/api/locations")
      .then(r => r.json())
      .then((locs: any[]) => {
        setLocations(locs);
        // Auto-select if only one location or use GPS
        if (locs.length === 1) { setLocationId(locs[0].id); return; }
        if (!navigator.geolocation) return;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            let closest: any = null, minDist = Infinity;
            locs.forEach(loc => {
              if (loc.latitude && loc.longitude) {
                const d = getDistanceKm(pos.coords.latitude, pos.coords.longitude, loc.latitude, loc.longitude);
                if (d < minDist) { minDist = d; closest = loc; }
              }
            });
            if (closest) setLocationId(closest.id);
          },
          () => {},
          { enableHighAccuracy: true, timeout: 5000 }
        );
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!locationId) { setItems([]); setOpnameData({}); return; }
    fetch("/api/inventory")
      .then(r => r.json())
      .then((allItems: any[]) => {
        // Deduplicate by id
        const seen = new Set<string>();
        const deduped = allItems.filter(i => { if (seen.has(i.id)) return false; seen.add(i.id); return true; });
        setItems(deduped);
        const init: Record<string, number | ""> = {};
        deduped.forEach(i => { init[i.id] = ""; });
        setOpnameData(init);
      })
      .catch(console.error);
  }, [locationId]);

  const handleInputChange = (itemId: string, val: string) => {
    setOpnameData(prev => ({ ...prev, [itemId]: val === "" ? "" : Number(val) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      if (!locationId) throw new Error("Pilih lokasi terlebih dahulu.");
      const itemsToSubmit = Object.keys(opnameData)
        .filter(id => opnameData[id] !== "")
        .map(id => ({ inventoryItemId: id, physicalQty: opnameData[id] as number }));
      if (itemsToSubmit.length === 0) throw new Error("Anda belum mengisi stok fisik apa pun.");

      const res = await fetch("/api/inventory/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId, items: itemsToSubmit }),
      });
      if (!res.ok) { const b = await res.json(); throw new Error(b.error || "Gagal menyimpan opname"); }

      showAlert("Opname berhasil! Memuat halaman transfer...", { type: "success" });
      setTimeout(() => {
        router.push(`/mobile/transfer?to=${locationId}&refillBuffer=true`);
      }, 1500);
    } catch (err: any) {
      showAlert(err.message, { type: "error" });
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

      <div className="flex-1 overflow-y-auto p-4 bg-gray-50 flex flex-col pb-24">
        <div className="bg-white p-4 rounded-xl border shadow-sm mb-4 shrink-0">
          <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">Pilih Lokasi Audit</label>
          <select value={locationId} onChange={e => setLocationId(e.target.value)}
            className="w-full border p-3 rounded-lg bg-gray-50 focus:bg-white transition-colors outline-none">
            <option value="">-- Pilih Lokasi --</option>
            {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name} {loc.type === "CAFE" ? "(Cafe)" : "(Gudang)"}</option>)}
          </select>
        </div>

        {locationId && items.length > 0 && (
          <form id="opnameForm" onSubmit={handleSubmit} className="space-y-3 flex-1">
            <div className="flex items-center gap-2 p-3 bg-blue-50 text-blue-800 rounded-lg text-sm font-medium mb-2 border border-blue-200">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <p>Kosongkan barang yang tidak ingin diubah jumlahnya.</p>
            </div>

            {items.map(item => {
              const sysQty = item.stocks?.find((s: any) => s.locationId === locationId)?.quantity || 0;
              const physQty = opnameData[item.id];
              const isMatched = physQty !== "" && Number(physQty) === sysQty;

              return (
                <div key={item.id}
                  className={`bg-white border rounded-xl overflow-hidden shadow-sm transition-colors ${isMatched ? "border-green-400" : physQty !== "" && Number(physQty) < item.minStock ? "border-red-400" : "border-gray-200 hover:border-bbc-primary/50"}`}>
                  <div className="p-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                    <div className="flex items-center gap-2 min-w-0">
                      {isMatched
                        ? <CheckSquare className="w-4 h-4 text-green-500 shrink-0" />
                        : <Square className="w-4 h-4 text-gray-300 shrink-0" />}
                      <span className="font-bold text-gray-900 text-sm truncate">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.minStock > 0 && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${physQty !== "" && Number(physQty) < item.minStock ? "bg-red-100 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                          BUF {item.minStock}
                        </span>
                      )}
                      <span className="text-[10px] px-2 py-0.5 bg-gray-200 text-gray-700 rounded uppercase tracking-widest font-bold">{item.unit}</span>
                    </div>
                  </div>

                  <div className="p-3 flex items-center gap-3">
                    <div className="flex-1 flex flex-col items-center p-2 bg-gray-50 rounded-lg border border-gray-100 gap-2">
                      <div className="text-[10px] text-gray-500 uppercase tracking-wide font-bold">Sistem</div>
                      <div className="font-mono text-lg font-bold text-gray-800">{sysQty}</div>
                      <button type="button" onClick={() => handleInputChange(item.id, String(sysQty))}
                        className="w-full text-[10px] font-bold bg-green-100 hover:bg-green-200 text-green-700 py-1.5 rounded transition-colors">
                        SESUAI
                      </button>
                    </div>
                    <div className="flex-none text-gray-300 text-xl font-bold">=</div>
                    <div className="flex-1 flex flex-col items-center">
                      <div className="text-[10px] text-bbc-primary uppercase tracking-wide font-bold mb-2">Fisik (Aktual)</div>
                      <input type="number" min="0" step="0.01" placeholder="Qty"
                        value={physQty === undefined ? "" : physQty}
                        onChange={e => handleInputChange(item.id, e.target.value)}
                        className={`w-full border-2 focus:border-bbc-primary p-3 rounded-lg text-center font-mono font-bold text-lg transition-colors outline-none shadow-inner ${isMatched ? "border-green-400 bg-green-50 text-green-700" : physQty !== "" && Number(physQty) < item.minStock ? "border-red-400 bg-red-50 text-red-700" : "border-gray-200 bg-white text-bbc-primary"}`} />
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
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md p-4 bg-white border-t shadow-lg">
          <button type="submit" form="opnameForm" disabled={isLoading}
            className="w-full bg-black text-white p-4 rounded-xl font-bold flex justify-center items-center shadow-lg hover:bg-gray-800 disabled:opacity-50 active:scale-95 transition-transform">
            {isLoading ? "Menyimpan..." : <><Save className="w-5 h-5 mr-2" /> Submit Opname</>}
          </button>
        </div>
      )}
    </div>
  );
}
