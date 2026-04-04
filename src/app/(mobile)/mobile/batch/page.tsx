"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Save, Plus, Trash2, Calculator, PackageCheck } from "lucide-react";
import Link from "next/link";
import { useAlert } from "@/components/ui/AlertContext";

export default function BatchProductionPage() {
  const [locations, setLocations] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);

  const [locationId, setLocationId] = useState("");
  const [outputItemId, setOutputItemId] = useState("");
  const [outputQuantity, setOutputQuantity] = useState<number | "">("");
  const [currentRecipe, setCurrentRecipe] = useState<any>(null);

  const [inputs, setInputs] = useState<any[]>([{ inputItemId: "", inputQuantity: 1 }]);

  const [isLoading, setIsLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(true);
  const [error, setError] = useState("");
  const { showAlert } = useAlert();

  const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const autoSelectLocation = (locData: any[]) => {
    const cafes = locData.filter(l => l.type === "CAFE");
    if (cafes.length === 1) { setLocationId(cafes[0].id); setGpsLoading(false); return; }
    if (!navigator.geolocation) { setGpsLoading(false); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        let closest: any = null, minDist = Infinity;
        cafes.forEach(cafe => {
          if (cafe.latitude && cafe.longitude) {
            const d = getDistanceKm(pos.coords.latitude, pos.coords.longitude, cafe.latitude, cafe.longitude);
            if (d < minDist) { minDist = d; closest = cafe; }
          }
        });
        if (closest) setLocationId(closest.id);
        setGpsLoading(false);
      },
      () => setGpsLoading(false),
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  useEffect(() => {
    Promise.all([fetch("/api/locations"), fetch("/api/inventory")])
      .then(async ([locRes, itmRes]) => {
        if (locRes.ok) { const d = await locRes.json(); setLocations(d); autoSelectLocation(d); }
        if (itmRes.ok) setItems(await itmRes.json());
      })
      .catch(e => { console.error(e); setGpsLoading(false); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!outputItemId) { setCurrentRecipe(null); setInputs([{ inputItemId: "", inputQuantity: 1 }]); return; }
    fetch(`/api/inventory/batch-recipes/${outputItemId}`)
      .then(r => r.json())
      .then(data => {
        if (data?.items?.length > 0) {
          setCurrentRecipe(data);
          setOutputQuantity(data.baseOutputQuantity);
          setInputs(data.items.map((i: any) => ({ inputItemId: i.inputItemId, inputQuantity: i.quantityNeeded })));
          showAlert("Formula BATCH otomatis dimuat", { type: "success" });
        } else {
          setCurrentRecipe(null);
          setInputs([{ inputItemId: "", inputQuantity: 1 }]);
        }
      })
      .catch(console.error);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outputItemId]);

  const handleOutputQuantityChange = (val: string) => {
    const num = val === "" ? "" : Number(val);
    setOutputQuantity(num);
    if (currentRecipe && num !== "" && Number(num) > 0) {
      const multiplier = Number(num) / currentRecipe.baseOutputQuantity;
      setInputs(currentRecipe.items.map((i: any) => ({
        inputItemId: i.inputItemId,
        inputQuantity: Number((i.quantityNeeded * multiplier).toFixed(2)),
      })));
    }
  };

  const semiFinishedItems = items.filter(i => i.type === "SEMI_FINISHED");

  const updateInput = (index: number, field: string, val: string | number) => {
    const newInputs = [...inputs];
    newInputs[index][field] = val;
    setInputs(newInputs);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      if (!locationId || !outputItemId || !outputQuantity) throw new Error("Lengkapi lokasi, output, dan jumlah.");
      if (inputs.some(i => !i.inputItemId || Number(i.inputQuantity) <= 0)) throw new Error("Semua bahan harus diisi dengan jumlah > 0.");

      const res = await fetch("/api/inventory/batch-production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId,
          outputItemId,
          outputQuantity: Number(outputQuantity),
          inputs: inputs.map(i => ({ inputItemId: i.inputItemId, inputQuantity: Number(i.inputQuantity) })),
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Gagal submit"); }

      showAlert("Batch production berhasil dicatat!", { type: "success" });
      setOutputItemId("");
      setOutputQuantity("");
      setInputs([{ inputItemId: "", inputQuantity: 1 }]);
      setCurrentRecipe(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white max-w-md mx-auto relative shadow-lg">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Batch Production</h1>
          <p className="text-xs opacity-80">Produksi Semi-Finished Goods</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-5 pb-24">
        {error && <div className="bg-red-50 text-red-700 border border-red-200 p-3 rounded-xl text-sm font-bold">{error}</div>}

        {/* Location */}
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
            Lokasi Produksi {gpsLoading && <span className="text-bbc-primary animate-pulse ml-1">GPS...</span>}
          </label>
          <select required value={locationId} onChange={e => setLocationId(e.target.value)}
            className="w-full border-2 border-gray-200 rounded-xl p-3 bg-gray-50 focus:bg-white focus:border-bbc-primary transition-colors font-bold outline-none">
            <option value="">-- Pilih Lokasi --</option>
            {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name} {loc.type === "CAFE" ? "(Cafe)" : "(Gudang)"}</option>)}
          </select>
        </div>

        {/* Output */}
        <div className="p-4 bg-green-50 border border-green-200 rounded-xl space-y-3">
          <h2 className="font-bold text-green-800 flex items-center gap-2 text-sm">
            <PackageCheck className="w-4 h-4" /> Target Output (Semi-Finished)
          </h2>
          <select required value={outputItemId} onChange={e => setOutputItemId(e.target.value)}
            className="w-full border border-green-300 rounded-xl p-3 bg-white font-bold outline-none focus:border-green-500">
            <option value="">-- Pilih Hasil Produksi --</option>
            {semiFinishedItems.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <div className="flex items-center gap-2">
            <input type="number" min="1" step="1" required placeholder="×"
              value={outputQuantity !== "" && currentRecipe ? Math.round(Number(outputQuantity) / currentRecipe.baseOutputQuantity) : outputQuantity}
              onChange={e => {
                const batches = Number(e.target.value) || 0;
                if (currentRecipe) {
                  handleOutputQuantityChange(String(batches * currentRecipe.baseOutputQuantity));
                } else {
                  handleOutputQuantityChange(e.target.value);
                }
              }}
              onKeyDown={e => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
              className="flex-1 border border-green-300 rounded-xl p-3 bg-white font-black text-xl text-center outline-none focus:border-green-500" />
            <span className="text-sm font-bold text-green-700 bg-green-100 px-3 py-3 rounded-xl whitespace-nowrap">
              batch
            </span>
          </div>
          {/* Quick batch buttons */}
          <div className="grid grid-cols-6 gap-2">
            {[1, 3, 5, 10, 15, 20].map(n => (
              <button key={n} type="button"
                onClick={() => currentRecipe ? handleOutputQuantityChange(String(n * currentRecipe.baseOutputQuantity)) : handleOutputQuantityChange(String(n))}
                className={`py-2 rounded-lg text-sm font-bold transition-all active:scale-95 ${
                  outputQuantity !== "" && currentRecipe && Math.round(Number(outputQuantity) / currentRecipe.baseOutputQuantity) === n
                    ? "bg-green-600 text-white shadow" : "bg-white text-green-700 border border-green-200"
                }`}>×{n}</button>
            ))}
          </div>
          {currentRecipe && outputQuantity !== "" && (
            <div className="flex items-center gap-2 text-green-700 text-xs font-bold bg-green-100 p-2 rounded-lg">
              <Calculator className="w-4 h-4" /> {Math.round(Number(outputQuantity) / currentRecipe.baseOutputQuantity)} batch = {outputQuantity}g
            </div>
          )}
        </div>

        {/* Inputs */}
        <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl space-y-3">
          <h2 className="font-bold text-orange-800 text-sm">Bahan Baku yang Dipakai</h2>
          {inputs.map((input, idx) => (
            <div key={idx} className="flex flex-col gap-2 p-3 bg-white border border-orange-100 rounded-xl">
              <div className="flex gap-2">
                <select required value={input.inputItemId} onChange={e => updateInput(idx, "inputItemId", e.target.value)}
                  className="flex-1 border border-gray-300 rounded-lg p-2 text-sm outline-none">
                  <option value="">-- Pilih Bahan --</option>
                  {items.map(item => <option key={item.id} value={item.id}>{item.name} ({item.unit})</option>)}
                </select>
                <button type="button" onClick={() => setInputs(inputs.filter((_, i) => i !== idx))}
                  disabled={inputs.length === 1} className="p-2 text-red-500 bg-red-50 rounded-lg disabled:opacity-50">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <input type="number" min="0" step="0.01" required placeholder="Jumlah Dipakai"
                value={input.inputQuantity}
                onChange={e => updateInput(idx, "inputQuantity", e.target.value)}
                onKeyDown={e => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
                className={`w-full border rounded-lg p-2.5 text-center font-bold ${currentRecipe ? "border-green-300 bg-green-50 text-green-900" : "border-gray-300 bg-white"} outline-none`} />
            </div>
          ))}
          <button type="button" onClick={() => setInputs([...inputs, { inputItemId: "", inputQuantity: 1 }])}
            className="w-full py-2.5 border-2 border-dashed border-orange-300 text-orange-700 font-bold rounded-xl flex items-center justify-center text-sm hover:bg-orange-100 transition-colors">
            <Plus className="w-4 h-4 mr-1" /> Tambah Bahan
          </button>
        </div>
      </form>

      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md p-4 bg-white border-t shadow-lg">
        <button onClick={handleSubmit} disabled={isLoading}
          className="w-full bg-black text-white p-4 rounded-xl font-bold flex items-center justify-center shadow-lg hover:bg-gray-800 disabled:opacity-50 active:scale-95 transition-transform">
          {isLoading ? "Memproses..." : <><Save className="w-5 h-5 mr-2" /> Simpan Batch Production</>}
        </button>
      </div>
    </div>
  );
}
