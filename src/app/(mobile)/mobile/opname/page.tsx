"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { ArrowLeft, Save, ShieldAlert, CheckSquare, Square, BookmarkCheck, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAlert } from "@/components/ui/AlertContext";

const CATEGORIES: { label: string; names: string[] }[] = [
  { label: "IMPORTANT", names: ["Jungle Juice - Jeruk", "Brookfarm Fresh Milk", "Rich Milk", "Air Cleo"] },
  { label: "COFFEE BEANS", names: ["Midnight Express House Blend", "Arabica L Roaster"] },
  { label: "PANDURASA", names: ["RICH - WTB", "Alternative - Oat Milk", "Dripp ButterScotch", "DRIPP Hazelnut", "DRIPP Pistachio", "Torani - Irish Cream", "MXR - Guava Fruit Puree", "MXR - Lime Fruit Puree", "TWN - Green Tea", "TWN - Wildberry", "TWN - Earl Grey"] },
  { label: "MONIN", names: ["Monin - Frosted Mint", "Monin - Hazelnut", "Monin - Lychee", "Monin - Vanilla", "Monin - Strawberry", "Monin Strawberry Puree", "Monin - Tiramisu", "Davinci White Chocolate Sauce", "Davinci Salted Caramel Sauce"] },
  { label: "CHOCOLATE & TEA", names: ["Matcha Heizl", "Dillco - Chocolate Java", "Warung Teh Greentea", "Black Tea - Dilltea"] },
  { label: "OTHERS", names: ["Himalayan Salt", "Garam", "Hibiscus", "Pistachio Sauce", "SKM - Carnation", "Fructose", "Lychee Can", "Crumble La Kreiva", "Gula Putih", "Kinako", "Biji Selasih", "Rose Petals", "Gula Aren Semut", "MGI Peach Jam", "Mango Syrup", "Konjac Jelly", "Chia Seed", "Zozo Biru", "Zozo Lemon"] },
  { label: "DISPOSABLE", names: ["Strawless Lid", "Cup Plastik", "Cup Kertas", "Pisau Kayu", "Garpu Kayu", "Piring Pastry"] },
  { label: "OPERASIONAL", names: ["Sedotan Kecil", "Sedotan Besar", "Tissue Livi", "Plastik 10", "Plastik 20", "Plastik 25", "Plastik Panjang (2 Cups)", "Pastry Paper Bag", "Kertas Bulat (Takeaway)", "Kertas Tatakan Pastry", "Cardboard Tray", "Cable Ties", "Thermal Paper Sticker Epson", "Thermal Paper BCA", "Thermal Paper Printer", "Cling Wrap"] },
  { label: "IQOS", names: ["IQOS Iluma I One (Stock)", "Terea Black Green (Stock)", "Terea Black Purple (Stock)", "Terea Black Ruby (Stock)", "Terea Blue (Stock)", "Terea Oasis Pearl (Stock)", "Terea Riviera Pearl (Stock)", "Terea Yugen (Stock)"] },
  { label: "PASTRY", names: ["Almond Croissant", "Butter Croissant", "Smoked Beef & Cheese Croissant", "Pain Suisse", "Blueberry Pie", "Chewy Dubai Cookie", "Butter Tteok", "Banana Bread"] },
  { label: "FOAM", names: ["Irish Foam", "Kinako Foam", "Mango Foam", "Pistachio Foam", "Sea Salt Foam", "Sour Base"] },
];

// Skip non-countable units (shot = espresso dose, serving = old format)
// Skip SEMI_FINISHED items that are NOT foam/sour-base (Simple Syrup, tea bases, espresso)
// — those go directly to opex and don't need physical counting
const SKIP_UNITS = new Set(["shot", "serving"]);
const SKIP_ITEMS = new Set(["Es Batu"]);
const SKIP_SEMI_FINISHED = new Set([
  "Arabica Espresso", "Houseblend Espresso",
  "Simple Syrup",
  "Black Tea Base", "Green Tea Base",
  "Es Batu",
]);

const CATEGORY_COLORS: Record<string, string> = {
  "IMPORTANT": "bg-red-700",
  "COFFEE BEANS": "bg-amber-900",
  "PANDURASA": "bg-bbc-primary",
  "MONIN": "bg-purple-700",
  "CHOCOLATE & TEA": "bg-emerald-800",
  "OTHERS": "bg-gray-600",
  "DISPOSABLE": "bg-blue-700",
  "OPERASIONAL": "bg-slate-700",
  "IQOS": "bg-cyan-700",
  "PASTRY": "bg-amber-600",
  "FOAM": "bg-pink-600",
  "Belum Dikategorikan": "bg-orange-600",
};

export default function StockOpnamePage() {
  const router = useRouter();
  const { showAlert } = useAlert();

  const [locations, setLocations] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [locationId, setLocationId] = useState("");
  const [opnameData, setOpnameData] = useState<Record<string, number | "">>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);
  const [showUndo, setShowUndo] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInitialized = useRef(false);
  // Idempotency key: generated on first submit attempt, reused across retries
  // (504/network errors), cleared after successful submit or hard error.
  const submissionIdRef = useRef<string | null>(null);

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
    if (!locationId) { setItems([]); setOpnameData({}); setDraftSavedAt(null); isInitialized.current = false; return; }

    Promise.all([
      fetch("/api/inventory").then(r => r.json()),
      fetch(`/api/inventory/opname/draft?locationId=${locationId}`).then(r => r.ok ? r.json() : null).catch(() => null),
    ])
      .then(([allItems, draft]: [any[], any]) => {
        const seen = new Set<string>();
        const deduped = allItems
          .filter(i => { if (seen.has(i.id)) return false; seen.add(i.id); return true; })
          .filter(i => !SKIP_UNITS.has(i.unit))
          .filter(i => !SKIP_SEMI_FINISHED.has(i.name))
          .filter(i => !SKIP_ITEMS.has(i.name));
        setItems(deduped);

        const init: Record<string, number | ""> = {};
        deduped.forEach(i => { init[i.id] = ""; });

        if (draft?.data && typeof draft.data === "object") {
          const restored: Record<string, number | ""> = { ...init };
          Object.keys(draft.data as Record<string, unknown>).forEach(id => {
            if (id in restored) restored[id] = (draft.data as Record<string, number | "">)[id];
          });
          setOpnameData(restored);
          setDraftSavedAt(new Date(draft.savedAt));
          showAlert("Draft opname sebelumnya dimuat.", { type: "info" });
        } else {
          setOpnameData(init);
          setDraftSavedAt(null);
        }
        isInitialized.current = true;
      })
      .catch(console.error);
  }, [locationId]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveDraft = useCallback(async () => {
    if (!locationId || !isInitialized.current) return;
    setIsSavingDraft(true);
    try {
      await fetch("/api/inventory/opname/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId, data: opnameData }),
      });
      setDraftSavedAt(new Date());
    } catch { /* ignore */ } finally {
      setIsSavingDraft(false);
    }
  }, [locationId, opnameData]);

  const clearDraft = async () => {
    if (!locationId) return;
    await fetch(`/api/inventory/opname/draft?locationId=${locationId}`, { method: "DELETE" });
    const init: Record<string, number | ""> = {};
    items.forEach(i => { init[i.id] = ""; });
    setOpnameData(init);
    setDraftSavedAt(null);
  };

  const categorized = (() => {
    const allCategoryNames = new Set(CATEGORIES.flatMap(c => c.names));
    const byName = Object.fromEntries(items.map(i => [i.name, i]));
    const groups: { label: string; items: any[] }[] = CATEGORIES.map(cat => ({
      label: cat.label,
      items: cat.names.map(n => byName[n]).filter(Boolean),
    })).filter(g => g.items.length > 0);
    const uncategorized = items.filter(i => !allCategoryNames.has(i.name));
    if (uncategorized.length > 0) groups.push({ label: "Belum Dikategorikan", items: uncategorized });
    return groups;
  })();

  const handleInputChange = (itemId: string, val: string) => {
    setOpnameData(prev => ({ ...prev, [itemId]: val === "" ? "" : Number(val) }));
  };

  // Add fraction to sealed count (e.g. 2 + ½ = 2.5)
  const addFraction = (itemId: string, fraction: number) => {
    setOpnameData(prev => {
      const cur = prev[itemId];
      const base = cur === "" ? 0 : Math.floor(Number(cur));
      return { ...prev, [itemId]: base + fraction };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    // Stamp count time once per submission attempt; reuse on retry so server can
    // align Moka sync window to the actual count moment, not the retry moment.
    if (!submissionIdRef.current) {
      submissionIdRef.current = crypto.randomUUID();
    }
    const opnameDate = new Date().toISOString();
    try {
      if (!locationId) throw new Error("Pilih lokasi terlebih dahulu.");
      const itemsToSubmit = Object.keys(opnameData)
        .filter(id => opnameData[id] !== "")
        .map(id => ({ inventoryItemId: id, physicalQty: opnameData[id] as number }));
      if (itemsToSubmit.length === 0) throw new Error("Anda belum mengisi stok fisik apa pun.");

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
        let errMsg = "Gagal menyimpan opname";
        try {
          const b = await res.json();
          errMsg = b.error || errMsg;
        } catch {
          if (res.status === 504 || res.status === 502 || res.status === 503) {
            errMsg = `Server timeout (HTTP ${res.status}). Submission mungkin sudah tersimpan — JANGAN klik ulang. Cek di History dulu.`;
          }
        }
        throw new Error(errMsg);
      }

      // Success — clear submission key so next opname gets a fresh one
      submissionIdRef.current = null;
      await fetch(`/api/inventory/opname/draft?locationId=${locationId}`, { method: "DELETE" });
      showAlert("Opname berhasil disimpan!", { type: "success" });
      setShowUndo(true);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => {
        setShowUndo(false);
        router.push("/mobile/batch?tab=riwayat");
      }, 15000);
    } catch (err: any) {
      // Network failure (TypeError "Failed to fetch") = server might still be processing
      // Keep submissionIdRef so retry uses same key (server idempotent)
      const isNetworkErr = err?.name === "TypeError" || /failed to fetch|network/i.test(err?.message ?? "");
      if (isNetworkErr) {
        showAlert(
          "Server timeout / network error. Submission mungkin sudah tersimpan. JANGAN klik ulang. Cek History — kalau ada, anggap sudah berhasil.",
          { type: "warning" }
        );
        setTimeout(() => router.push("/mobile/batch?tab=riwayat"), 4000);
      } else {
        showAlert(err.message, { type: "error" });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleUndo = async () => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoing(true);
    try {
      const res = await fetch("/api/inventory/opname/undo", { method: "POST" });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Gagal undo"); }
      const data = await res.json();
      showAlert(`Opname di-undo! ${data.undone} item dikembalikan.`, { type: "success" });
      setShowUndo(false);
    } catch (e: any) {
      showAlert(e.message, { type: "error" });
    } finally {
      setUndoing(false);
    }
  };

  const filledCount = Object.values(opnameData).filter(v => v !== "").length;

  return (
    <div className="flex flex-col h-full bg-white max-w-md mx-auto relative shadow-lg">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Stock Opname</h1>
          <p className="text-xs opacity-80">Sinkronisasi Fisik &amp; Sistem</p>
        </div>
        <div className="flex items-center gap-2">
          {filledCount > 0 && (
            <span className="bg-white/20 text-white text-xs font-bold px-2 py-1 rounded-full">
              {filledCount} diisi
            </span>
          )}
          {draftSavedAt && (
            <span className="flex items-center gap-1 bg-green-500/80 text-white text-[10px] font-bold px-2 py-1 rounded-full">
              <BookmarkCheck className="w-3 h-3" />
              {draftSavedAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto bg-gray-50 pb-32">
        <div className="p-4">
          <div className="bg-white p-4 rounded-xl border shadow-sm mb-4">
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">Pilih Lokasi Audit</label>
            <select value={locationId} onChange={e => setLocationId(e.target.value)}
              className="w-full border p-3 rounded-lg bg-gray-50 focus:bg-white transition-colors outline-none">
              <option value="">-- Pilih Lokasi --</option>
              {locations.map(loc => (
                <option key={loc.id} value={loc.id}>{loc.name} {loc.type === "CAFE" ? "(Cafe)" : "(Gudang)"}</option>
              ))}
            </select>
          </div>

          {locationId && items.length > 0 && (
            <form id="opnameForm" onSubmit={handleSubmit} className="space-y-6">
              <div className="flex items-center gap-2 p-3 bg-blue-50 text-blue-800 rounded-lg text-sm font-medium border border-blue-200">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <p>Kosongkan barang yg tidak ingin diubah. Gunakan <b>¼ ½ ¾</b> untuk container yang sudah terbuka.</p>
              </div>

              {categorized.map(group => (
                <div key={group.label}>
                  <div className={`flex items-center gap-2 px-3 py-2 rounded-lg mb-3 ${CATEGORY_COLORS[group.label] || "bg-gray-600"}`}>
                    <span className="text-white font-black text-xs tracking-widest uppercase">{group.label}</span>
                    <span className="ml-auto text-white/70 text-xs font-bold">{group.items.length} item</span>
                  </div>

                  <div className="space-y-3">
                    {group.items.map(item => {
                      const sysQty = item.stocks?.find((s: any) => s.locationId === locationId)?.quantity || 0;
                      const physQty = opnameData[item.id];
                      const isMatched = physQty !== "" && Number(physQty) === sysQty;
                      const isBelowBuffer = physQty !== "" && item.minStock > 0 && Number(physQty) < item.minStock;

                      return (
                        <div key={item.id}
                          className={`bg-white border rounded-xl overflow-hidden shadow-sm transition-colors ${
                            isMatched ? "border-green-400" : isBelowBuffer ? "border-red-400" : "border-gray-200"
                          }`}>
                          <div className="p-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                            <div className="flex items-center gap-2 min-w-0">
                              {isMatched
                                ? <CheckSquare className="w-4 h-4 text-green-500 shrink-0" />
                                : <Square className="w-4 h-4 text-gray-300 shrink-0" />}
                              <span className="font-bold text-gray-900 text-sm truncate">{item.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {item.minStock > 0 && (
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${isBelowBuffer ? "bg-red-100 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                                  BUF {item.minStock}
                                </span>
                              )}
                              <span className="text-[10px] px-2 py-0.5 bg-gray-200 text-gray-700 rounded uppercase tracking-widest font-bold">{(item as any).purchaseUnit ?? item.unit}</span>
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
                            <div className="flex-1 flex flex-col items-center gap-2">
                              <div className="text-[10px] text-bbc-primary uppercase tracking-wide font-bold">Fisik (Aktual)</div>
                              <input type="number" min="0" step="0.01" placeholder="Qty"
                                value={physQty === undefined ? "" : physQty}
                                onChange={e => handleInputChange(item.id, e.target.value)}
                                className={`w-full border-2 focus:border-bbc-primary p-3 rounded-lg text-center font-mono font-bold text-lg transition-colors outline-none shadow-inner ${
                                  isMatched ? "border-green-400 bg-green-50 text-green-700" :
                                  isBelowBuffer ? "border-red-400 bg-red-50 text-red-700" :
                                  "border-gray-200 bg-white text-bbc-primary"
                                }`} />
                              {/* Quick-select for opened containers */}
                              <div className="flex gap-1 w-full">
                                {[["¼", 0.25], ["½", 0.5], ["¾", 0.75]].map(([label, val]) => (
                                  <button key={String(label)} type="button"
                                    onClick={() => addFraction(item.id, val as number)}
                                    className="flex-1 text-xs font-bold bg-gray-100 hover:bg-bbc-primary hover:text-white text-gray-600 py-1 rounded transition-colors">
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
                </div>
              ))}
            </form>
          )}

          {locationId && items.length === 0 && (
            <div className="text-center p-8 text-gray-400 mt-10">Data tidak ditemukan.</div>
          )}
        </div>
      </div>

      {locationId && (
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md p-3 bg-white border-t shadow-lg space-y-2">
          <div className="flex gap-2">
            <button type="button" onClick={saveDraft} disabled={isSavingDraft || filledCount === 0}
              className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-bold flex justify-center items-center gap-2 hover:bg-gray-200 disabled:opacity-40 active:scale-95 transition-transform text-sm">
              <BookmarkCheck className="w-4 h-4" />
              {isSavingDraft ? "Menyimpan..." : "Simpan Sementara"}
            </button>
            {draftSavedAt && (
              <button type="button" onClick={clearDraft}
                className="p-3 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <button type="submit" form="opnameForm" disabled={isLoading}
            className="w-full bg-black text-white p-4 rounded-xl font-bold flex justify-center items-center shadow-lg hover:bg-gray-800 disabled:opacity-50 active:scale-95 transition-transform">
            {isLoading ? "Menyimpan..." : <><Save className="w-5 h-5 mr-2" /> Submit Opname</>}
          </button>
        </div>
      )}

      {/* Undo toast — 15 seconds after submit */}
      {showUndo && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 max-w-sm w-[90%] bg-gray-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 z-50">
          <p className="text-sm">Opname berhasil disimpan</p>
          <button
            onClick={handleUndo}
            disabled={undoing}
            className="shrink-0 bg-white text-gray-900 px-4 py-1.5 rounded-xl font-bold text-sm active:scale-95 transition-transform flex items-center gap-1"
          >
            <Undo2 className="w-3.5 h-3.5" />
            {undoing ? "..." : "UNDO"}
          </button>
        </div>
      )}
    </div>
  );
}
