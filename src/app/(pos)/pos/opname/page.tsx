"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Save, ShieldAlert, CheckCircle, MapPinned, CheckSquare, Square, BookmarkCheck, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import PosPageHeader from "@/components/pos/PosPageHeader";
import { useAlert } from "@/components/ui/AlertContext";

export default function StockOpnamePage() {
  const router = useRouter();
  const { showAlert } = useAlert();
  const [locations, setLocations] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [locationId, setLocationId] = useState("");
  const submissionIdRef = useRef<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);

  const [opnameData, setOpnameData] = useState<Record<string, number | "">>({});

  useEffect(() => {
    async function fetchLocations() {
      try {
        const res = await fetch("/api/locations");
        if (res.ok) {
            const data = await res.json();
            setLocations(data);
            autoSelectLocation(data);
        } else {
            setGpsLoading(false);
        }
      } catch (err) {
        console.error(err);
        setGpsLoading(false);
      }
    }
    fetchLocations();
  // eslint-disable-next-exhaustive-deps
  }, []);

  const getDistanceFromLatLonInKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; 
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLon / 2) * Math.sin(dLon / 2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); 
    return R * c; 
  };

  const autoSelectLocation = (locData: any[]) => {
      if (locData.length === 1) {
          setLocationId(locData[0].id);
          setGpsLoading(false);
          return;
      }

      if (!navigator.geolocation) {
          setGpsLoading(false);
          return;
      }

      navigator.geolocation.getCurrentPosition(
          (pos) => {
              const { latitude: lat, longitude: lng } = pos.coords;
              let closest: any = null;
              let minDistance = Infinity;

              locData.forEach(loc => {
                  if (loc.latitude && loc.longitude) {
                      const d = getDistanceFromLatLonInKm(lat, lng, loc.latitude, loc.longitude);
                      if (d < minDistance) {
                          minDistance = d;
                          closest = loc;
                      }
                  }
              });

              if (closest) {
                  setLocationId(closest.id);
                  showAlert(`Lokasi otomatis: ${closest.name}`, { type: "info" });
              }
              setGpsLoading(false);
          },
          (err) => {
              console.error("GPS Error", err);
              setGpsLoading(false);
          },
          { enableHighAccuracy: true, timeout: 5000 }
      );
  };

  useEffect(() => {
    if (!locationId) {
      setItems([]);
      setOpnameData({});
      return;
    }

    const controller = new AbortController();

    async function fetchStocksForLocation() {
      try {
        const [invRes, draftRes] = await Promise.all([
          fetch("/api/inventory", { signal: controller.signal }),
          fetch(`/api/inventory/opname/draft?locationId=${locationId}`, { signal: controller.signal }).catch(() => null),
        ]);
        if (!invRes.ok) return;
        const allItems = await invRes.json();
        const draft = draftRes?.ok ? await draftRes.json().catch(() => null) : null;

        const unique = Array.from(new Map(allItems.map((i: any) => [i.id, i])).values()) as any[];
        setItems(unique);

        const initialData: Record<string, number | ""> = {};
        unique.forEach((i: any) => { initialData[i.id] = ""; });

        if (draft?.data && typeof draft.data === "object") {
          const restored = { ...initialData };
          Object.keys(draft.data as Record<string, unknown>).forEach(id => {
            if (id in restored) restored[id] = (draft.data as Record<string, number | "">)[id];
          });
          setOpnameData(restored);
          setDraftSavedAt(new Date(draft.savedAt));
          showAlert("Draft opname sebelumnya dimuat.", { type: "info" });
        } else {
          setOpnameData(initialData);
          setDraftSavedAt(null);
        }
      } catch (err: any) {
        if (err.name !== "AbortError") console.error(err);
      }
    }

    fetchStocksForLocation();
    return () => controller.abort();
  }, [locationId]);

  const handleInputChange = (itemId: string, val: string) => {
    setOpnameData(prev => ({ ...prev, [itemId]: val === "" ? "" : Number(val) }));
  };

  const addFraction = (itemId: string, fraction: number) => {
    setOpnameData(prev => {
      const cur = prev[itemId];
      const base = cur === "" ? 0 : Math.floor(Number(cur));
      return { ...prev, [itemId]: base + fraction };
    });
  };

  const saveDraft = useCallback(async () => {
    if (!locationId) return;
    setIsSavingDraft(true);
    try {
      await fetch("/api/inventory/opname/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId, data: opnameData }),
      });
      setDraftSavedAt(new Date());
      showAlert("Draft opname disimpan.", { type: "success" });
    } catch { /* ignore */ } finally {
      setIsSavingDraft(false);
    }
  }, [locationId, opnameData]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearDraft = async () => {
    if (!locationId) return;
    await fetch(`/api/inventory/opname/draft?locationId=${locationId}`, { method: "DELETE" });
    const init: Record<string, number | ""> = {};
    items.forEach((i: any) => { init[i.id] = ""; });
    setOpnameData(init);
    setDraftSavedAt(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess(false);

    try {
      if (!locationId) throw new Error("Silakan pilih lokasi terlebih dahulu.");
      
      const itemsToSubmit = Object.keys(opnameData)
        .filter(id => opnameData[id] !== "")
        .map(id => ({
          inventoryItemId: id,
          physicalQty: opnameData[id] as number
        }));

      if (itemsToSubmit.length === 0) throw new Error("Anda belum mengisi stok fisik apa pun.");

      if (!submissionIdRef.current) {
        submissionIdRef.current = crypto.randomUUID();
      }
      const opnameDate = new Date().toISOString();

      const res = await fetch("/api/inventory/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId,
          items: itemsToSubmit,
          submissionId: submissionIdRef.current,
          opnameDate,
        }),
      });

      if (!res.ok) {
        let errMsg = "Gagal menyimpan stock opname";
        try {
          const body = await res.json();
          errMsg = body.error || errMsg;
        } catch {
          if (res.status === 504 || res.status === 502 || res.status === 503) {
            errMsg = `Server timeout (HTTP ${res.status}). Submission mungkin sudah tersimpan — JANGAN klik ulang.`;
          }
        }
        throw new Error(errMsg);
      }

      submissionIdRef.current = null;
      setSuccess(true);
      await fetch(`/api/inventory/opname/draft?locationId=${locationId}`, { method: "DELETE" });

      const otherLoc = locations.find(l => l.id !== locationId)?.id || "";
      showAlert("Opname berhasil! Mengarahkan ke form transfer...", { type: "success" });

      setTimeout(() => {
        setSuccess(false);
        router.push(`/pos/transfer?from=${otherLoc}&to=${locationId}&refillBuffer=true`);
      }, 1500);
      
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <PosPageHeader
        title="Stock Opname"
        subtitle="Sinkronisasi Stok Fisik & Sistem"
      />

      <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 flex flex-col w-full max-w-none">
        {error && <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200 text-sm font-bold shadow-sm mb-4">{error}</div>}
        {success && (
          <div className="bg-green-100 border border-green-300 text-green-700 p-4 rounded-xl text-sm mb-4 flex items-center font-bold shadow-sm">
            <CheckCircle className="w-6 h-6 mr-3 border-2 border-green-700 rounded-full bg-white text-green-700" /> 
            Data Stock Opname berhasil disimpan! Memuat halaman transfer...
          </div>
        )}

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm mb-6 shrink-0 relative overflow-hidden">
            {gpsLoading && (
                <div className="absolute inset-0 bg-white/70 flex justify-center items-center z-10 backdrop-blur-sm">
                    <span className="font-bold text-bbc-primary animate-pulse text-sm">Menemukan lokasi otomatis...</span>
                </div>
            )}
            <label className="text-sm font-bold text-gray-800 mb-2 flex items-center gap-2">
                <MapPinned className="w-5 h-5 text-gray-500" />
                Lokasi Audit
            </label>
            <select 
                value={locationId} 
                onChange={(e) => setLocationId(e.target.value)} 
                className="w-full border-2 border-gray-200 p-3.5 rounded-xl bg-gray-50 focus:bg-white focus:border-bbc-primary font-medium transition-colors outline-none"
            >
                <option value="">-- Pilih Lokasi --</option>
                {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name} {loc.type === "WAREHOUSE" ? "(Gudang)" : "(Cafe)"}</option>)}
            </select>
        </div>

        {locationId && items.length > 0 && (
          <form id="opnameForm" onSubmit={handleSubmit} className="space-y-4 flex-1 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center gap-3 p-4 bg-blue-50 text-blue-800 rounded-xl text-sm font-medium mb-2 border border-blue-200 shadow-sm">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <p>Kosongkan field input untuk barang yang <b>tidak ingin diubah</b> jumlahnya.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5">
                {items.map(item => {
                const sysQty = item.stocks?.find((s: any) => s.locationId === locationId)?.quantity || 0;
                const isMatched = opnameData[item.id] !== "" && Number(opnameData[item.id]) === sysQty;
                
                return (
                <div key={item.id} className={`bg-white border-2 ${isMatched ? 'border-green-300' : 'border-gray-200'} rounded-2xl p-4 shadow-sm flex flex-col gap-3 transition-colors`}>
                    <div className="flex justify-between items-start text-sm">
                    <div>
                        <span className="font-bold text-gray-900 text-base block mb-0.5">{item.name}</span>
                        <span className="text-[10px] px-2 py-0.5 bg-gray-100 text-gray-500 rounded font-bold uppercase tracking-wider">{(item as any).purchaseUnit ?? item.unit}</span>
                    </div>
                    </div>
                    
                    <div className="flex items-center gap-3 mt-1">
                        <div className="flex flex-col flex-1 gap-2">
                            <div className="text-xs text-gray-500 bg-gray-50 p-2.5 rounded-xl border border-gray-100 flex justify-between items-center gap-2">
                                <span className="shrink-0">Sistem:</span>
                                <span className="font-black text-gray-900 flex items-center gap-1">
                                    {sysQty % 1 !== 0 ? (
                                        <>
                                            <span className="text-amber-600">~{sysQty}</span>
                                            <span className="text-[9px] font-bold bg-amber-100 text-amber-600 border border-amber-200 px-1.5 py-0.5 rounded-full uppercase tracking-wider">est.</span>
                                        </>
                                    ) : sysQty}
                                </span>
                            </div>
                            <button
                            type="button"
                            onClick={() => handleInputChange(item.id, String(sysQty))}
                            className={`flex justify-center items-center gap-1.5 text-xs font-bold py-2.5 rounded-xl border transition-all active:scale-95 ${
                                isMatched 
                                ? "bg-green-100 text-green-700 border-green-200 shadow-sm" 
                                : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                            }`}
                            >
                            {isMatched ? <CheckSquare className="w-4 h-4"/> : <Square className="w-4 h-4"/>}
                            Sesuai Fisik
                            </button>
                        </div>
                        <div className="flex-1 flex flex-col gap-2">
                            <div className="relative flex items-center">
                              <span className="absolute left-3 text-gray-400 font-bold">=</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="Aktual Fisik"
                                value={opnameData[item.id] === undefined ? "" : opnameData[item.id]}
                                onChange={(e) => handleInputChange(item.id, e.target.value)}
                                className="w-full border-2 border-gray-200 focus:border-bbc-primary p-3 rounded-xl font-bold text-lg text-gray-800 text-center pl-8 transition-colors outline-none"
                              />
                            </div>
                            <div className="flex gap-1">
                              {([["¼", 0.25], ["½", 0.5], ["¾", 0.75]] as [string, number][]).map(([label, val]) => (
                                <button key={label} type="button"
                                  onClick={() => addFraction(item.id, val)}
                                  className="flex-1 text-xs font-bold bg-gray-100 hover:bg-bbc-primary hover:text-white text-gray-600 py-1.5 rounded-lg transition-colors">
                                  +{label}
                                </button>
                              ))}
                            </div>
                        </div>
                    </div>
                </div>
                );
                })}
            </div>
          </form>
        )}

        {locationId && items.length === 0 && (
          <div className="text-center p-12 text-gray-400 mt-10 bg-white rounded-2xl border-2 border-dashed border-gray-200">
            <ShieldAlert className="w-12 h-12 mb-3 text-gray-300 mx-auto" />
            <p className="font-bold">Data Inventory Kosong.</p>
            <p className="text-sm mt-1">Belum ada barang di sistem untuk di-opname.</p>
          </div>
        )}
      </div>

      {locationId && (
        <div className="p-4 md:p-6 bg-white border-t shrink-0 shadow-[0_-10px_30px_rgba(0,0,0,0.05)] sticky bottom-0 z-20 space-y-2">
          <div className="flex gap-2 max-w-6xl mx-auto">
            <button type="button" onClick={saveDraft} disabled={isSavingDraft}
              className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-bold flex justify-center items-center gap-2 hover:bg-gray-200 disabled:opacity-40 active:scale-95 transition-transform text-sm">
              <BookmarkCheck className="w-4 h-4" />
              {isSavingDraft ? "Menyimpan..." : draftSavedAt ? `Draft · ${draftSavedAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}` : "Simpan Sementara"}
            </button>
            {draftSavedAt && (
              <button type="button" onClick={clearDraft}
                className="p-3 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            form="opnameForm"
            disabled={isLoading}
            className="w-full max-w-6xl mx-auto bg-black text-white p-4 rounded-xl font-bold flex justify-center items-center shadow-lg hover:bg-gray-800 disabled:opacity-50 active:scale-95 transition-transform text-lg"
          >
            {isLoading ? "Menyimpan..." : <><Save className="w-6 h-6 mr-2" /> Konfirmasi Stock Opname</>}
          </button>
        </div>
      )}
    </div>
  );
}
