"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Save, Calculator, PackageCheck, Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAlert } from "@/components/ui/AlertContext";

type BatchRecipe = {
  outputItemId: string;
  outputItemName: string;
  outputUnit: string;
  baseOutputQuantity: number;
  items: { inputItemId: string; inputItemName: string; inputUnit: string; quantityNeeded: number }[];
};

type FoamEntry = {
  recipe: BatchRecipe;
  batches: number; // 0 = not selected
};

type HistoryEntry = {
  date: string;
  inventoryItemName: string;
  transactionType: string;
  quantityChange: number;
  balance: number;
};

export default function BatchProductionPage() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<"produce" | "history">(searchParams.get("tab") === "riwayat" ? "history" : "produce");
  const [locations, setLocations] = useState<any[]>([]);
  const [locationId, setLocationId] = useState("");
  const [foams, setFoams] = useState<FoamEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [results, setResults] = useState<{ name: string; success: boolean; error?: string }[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const { showAlert } = useAlert();

  // Auto-select cafe location
  useEffect(() => {
    fetch("/api/locations")
      .then(r => r.json())
      .then(locs => {
        setLocations(locs);
        const cafe = locs.find((l: any) => l.type === "CAFE");
        if (cafe) setLocationId(cafe.id);
      })
      .catch(console.error);
  }, []);

  // Load all semi-finished items and their batch recipes
  useEffect(() => {
    fetch("/api/inventory")
      .then(r => r.json())
      .then(async (items) => {
        const semiFinished = items.filter((i: any) => i.type === "SEMI_FINISHED" && !i.deletedAt);
        const entries: FoamEntry[] = [];

        for (const item of semiFinished) {
          try {
            const res = await fetch(`/api/inventory/batch-recipes/${item.id}`);
            if (!res.ok) continue;
            const recipe = await res.json();
            if (!recipe?.items?.length) continue;

            entries.push({
              recipe: {
                outputItemId: item.id,
                outputItemName: item.name,
                outputUnit: item.unit,
                baseOutputQuantity: recipe.baseOutputQuantity,
                items: recipe.items.map((ri: any) => ({
                  inputItemId: ri.inputItemId,
                  inputItemName: ri.inputItem?.name || ri.inputItemId,
                  inputUnit: ri.inputItem?.unit || "gram",
                  quantityNeeded: ri.quantityNeeded,
                })),
              },
              batches: 0,
            });
          } catch { /* skip items without recipes */ }
        }

        setFoams(entries);
        setLoadingData(false);
      })
      .catch(() => setLoadingData(false));
  }, []);

  const setBatches = (index: number, count: number) => {
    setFoams(prev => prev.map((f, i) => i === index ? { ...f, batches: count } : f));
  };

  const selectedCount = foams.filter(f => f.batches > 0).length;

  const handleSubmitAll = async () => {
    const selected = foams.filter(f => f.batches > 0);
    if (selected.length === 0) {
      showAlert("Pilih minimal 1 foam untuk diproduksi.", { type: "warning" });
      return;
    }
    if (!locationId) {
      showAlert("Pilih lokasi terlebih dahulu.", { type: "error" });
      return;
    }

    setIsLoading(true);
    setResults([]);
    const newResults: { name: string; success: boolean; error?: string }[] = [];

    for (const foam of selected) {
      const multiplier = foam.batches;
      const outputQty = foam.recipe.baseOutputQuantity * multiplier;
      const inputs = foam.recipe.items.map(i => ({
        inputItemId: i.inputItemId,
        inputQuantity: Number((i.quantityNeeded * multiplier).toFixed(2)),
      }));

      try {
        const res = await fetch("/api/inventory/batch-production", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            locationId,
            outputItemId: foam.recipe.outputItemId,
            outputQuantity: outputQty,
            inputs,
          }),
        });

        if (!res.ok) {
          const d = await res.json();
          newResults.push({ name: foam.recipe.outputItemName, success: false, error: d.error });
        } else {
          newResults.push({ name: foam.recipe.outputItemName, success: true });
        }
      } catch (err: any) {
        newResults.push({ name: foam.recipe.outputItemName, success: false, error: err.message });
      }
    }

    setResults(newResults);
    const successCount = newResults.filter(r => r.success).length;
    const failCount = newResults.filter(r => !r.success).length;

    if (failCount === 0) {
      showAlert(`${successCount} foam berhasil diproduksi!`, { type: "success" });
      // Reset all to 0
      setFoams(prev => prev.map(f => ({ ...f, batches: 0 })));
    } else {
      showAlert(`${successCount} berhasil, ${failCount} gagal. Cek detail di bawah.`, { type: "error" });
    }

    setIsLoading(false);
  };

  const fetchHistory = () => {
    setLoadingHistory(true);
    fetch("/api/inventory/batch-history")
      .then(r => r.json())
      .then(data => {
        setHistory(data);
        setLoadingHistory(false);
      })
      .catch(() => setLoadingHistory(false));
  };

  const QUICK_BUTTONS = [1, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75];

  return (
    <div className="flex flex-col h-full bg-gray-50 max-w-md mx-auto relative shadow-lg">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Batch Production</h1>
          <p className="text-xs opacity-80">Pilih foam & jumlah batch, simpan sekaligus</p>
        </div>
        {selectedCount > 0 && (
          <span className="bg-white text-bbc-primary text-xs font-black px-2.5 py-1 rounded-full">
            {selectedCount} dipilih
          </span>
        )}
      </header>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 bg-white shrink-0">
        <button
          onClick={() => setTab("produce")}
          className={`flex-1 py-3 text-sm font-bold text-center transition-colors ${
            tab === "produce" ? "text-bbc-primary border-b-2 border-bbc-primary" : "text-gray-400"
          }`}
        >Produksi</button>
        <button
          onClick={() => {
            setTab("history");
            if (history.length === 0) fetchHistory();
          }}
          className={`flex-1 py-3 text-sm font-bold text-center transition-colors ${
            tab === "history" ? "text-bbc-primary border-b-2 border-bbc-primary" : "text-gray-400"
          }`}
        >Riwayat</button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-28">
        {/* === HISTORY TAB === */}
        {tab === "history" && (
          <div className="space-y-4">
            {loadingHistory ? (
              <div className="text-center text-gray-400 py-12">Memuat riwayat...</div>
            ) : !history || (!(history as any).batchHistory?.length && !(history as any).opnameHistory?.length) ? (
              <div className="text-center text-gray-400 py-12">Belum ada riwayat.</div>
            ) : (
              <>
                {/* Batch Production History */}
                {(history as any).batchHistory?.length > 0 && (
                  <div>
                    <h3 className="font-bold text-sm text-gray-600 mb-2 uppercase tracking-wide">Batch Production</h3>
                    {(history as any).batchHistory.map((day: any) => (
                      <div key={day.date} className="bg-white rounded-xl border border-gray-200 p-3 mb-2">
                        <p className="text-xs font-bold text-gray-500 mb-2">{day.date}</p>
                        <div className="space-y-1">
                          {day.outputs.map((o: any, i: number) => (
                            <div key={i} className="flex justify-between text-sm">
                              <span className="font-medium text-green-700">+ {o.name}</span>
                              <span className="font-bold text-green-600">{o.quantity}g</span>
                            </div>
                          ))}
                          {day.inputs.map((inp: any, i: number) => (
                            <div key={i} className="flex justify-between text-xs text-gray-400">
                              <span>- {inp.name}</span>
                              <span>{inp.quantity.toFixed(1)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Opname History */}
                {(history as any).opnameHistory?.length > 0 && (
                  <div>
                    <h3 className="font-bold text-sm text-gray-600 mb-2 uppercase tracking-wide">Stock Opname</h3>
                    {(history as any).opnameHistory.map((day: any) => (
                      <div key={day.date} className="bg-white rounded-xl border border-gray-200 p-3 mb-2">
                        <p className="text-xs font-bold text-gray-500 mb-2">{day.date} · {day.items.length} selisih</p>
                        <div className="space-y-1">
                          {day.items.slice(0, 10).map((item: any, i: number) => (
                            <div key={i} className="flex justify-between text-xs">
                              <span className="text-gray-600">{item.name}</span>
                              <span className={`font-bold ${item.change > 0 ? "text-green-600" : "text-red-500"}`}>
                                {item.change > 0 ? "+" : ""}{item.change.toFixed(2)}
                              </span>
                            </div>
                          ))}
                          {day.items.length > 10 && (
                            <p className="text-[10px] text-gray-400 text-center">+{day.items.length - 10} lainnya</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* === PRODUCE TAB === */}
        {tab === "produce" && <>
        {/* Location (auto-selected, hidden if only 1) */}
        {locations.length > 1 && (
          <select value={locationId} onChange={e => setLocationId(e.target.value)}
            className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white font-bold outline-none text-sm">
            <option value="">-- Lokasi --</option>
            {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}

        {loadingData ? (
          <div className="text-center text-gray-400 py-12">Memuat resep foam...</div>
        ) : foams.length === 0 ? (
          <div className="text-center text-gray-400 py-12">Tidak ada semi-finished item dengan resep.</div>
        ) : (
          foams.map((foam, idx) => {
            const isSelected = foam.batches > 0;
            const totalOutput = foam.recipe.baseOutputQuantity * foam.batches;

            return (
              <div key={foam.recipe.outputItemId}
                className={`rounded-2xl border-2 overflow-hidden transition-all ${
                  isSelected ? "border-green-400 bg-green-50 shadow-md" : "border-gray-200 bg-white"
                }`}
              >
                {/* Header */}
                <div className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${isSelected ? "bg-green-500 text-white" : "bg-gray-100 text-gray-400"}`}>
                      {isSelected ? <Check className="w-5 h-5" /> : <PackageCheck className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900">{foam.recipe.outputItemName}</p>
                      <p className="text-[10px] text-gray-400">
                        1 batch = {foam.recipe.baseOutputQuantity}g · Bahan: {foam.recipe.items.map(i => i.inputItemName).join(", ")}
                      </p>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="text-xs font-black text-green-700 bg-green-200 px-2 py-1 rounded-full">
                      {totalOutput}g
                    </span>
                  )}
                </div>

                {/* Quick batch buttons */}
                <div className="px-4 pb-4">
                  <div className="grid grid-cols-6 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBatches(idx, 0)}
                      className={`py-2 rounded-lg text-xs font-bold transition-all active:scale-95 ${
                        foam.batches === 0
                          ? "bg-gray-300 text-white" : "bg-gray-100 text-gray-400"
                      }`}
                    >—</button>
                    {QUICK_BUTTONS.map(n => (
                      <button key={n} type="button"
                        onClick={() => setBatches(idx, n)}
                        className={`py-2 rounded-lg text-xs font-bold transition-all active:scale-95 ${
                          foam.batches === n
                            ? "bg-green-600 text-white shadow" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >×{n}</button>
                    ))}
                  </div>

                  {/* Custom input */}
                  {isSelected && !QUICK_BUTTONS.includes(foam.batches) && (
                    <p className="text-xs text-green-600 font-bold mt-2 text-center">Custom: ×{foam.batches}</p>
                  )}

                  {/* Ingredient breakdown when selected */}
                  {isSelected && (
                    <div className="mt-3 bg-white/80 rounded-xl p-3 space-y-1">
                      {foam.recipe.items.map((input, iIdx) => (
                        <div key={iIdx} className="flex justify-between text-xs">
                          <span className="text-gray-500">{input.inputItemName}</span>
                          <span className="font-bold text-gray-700">
                            {(input.quantityNeeded * foam.batches).toFixed(1)} {input.inputUnit}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Results */}
        {results.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-bold text-sm text-gray-600">Hasil Produksi:</h3>
            {results.map((r, i) => (
              <div key={i} className={`p-3 rounded-xl text-sm font-bold ${
                r.success ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
              }`}>
                {r.success ? "✅" : "❌"} {r.name} {r.error ? `— ${r.error}` : ""}
              </div>
            ))}
          </div>
        )}
        </>}
      </div>

      {/* Submit button — only on produce tab */}
      {tab === "produce" && (
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md p-4 bg-white border-t shadow-lg">
        <button
          onClick={handleSubmitAll}
          disabled={isLoading || selectedCount === 0}
          className="w-full bg-black text-white p-4 rounded-xl font-bold flex items-center justify-center shadow-lg hover:bg-gray-800 disabled:opacity-40 active:scale-95 transition-transform"
        >
          {isLoading ? "Memproses..." : (
            <>
              <Save className="w-5 h-5 mr-2" />
              Produksi {selectedCount} Foam
            </>
          )}
        </button>
      </div>
      )}
    </div>
  );
}
