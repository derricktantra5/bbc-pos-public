"use client";

import { useState, useEffect } from "react";
import { Save, Plus, Trash2, MapPinned, Beaker, Calculator, PackageCheck, AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAlert } from "@/components/ui/AlertContext";
import PosPageHeader from "@/components/pos/PosPageHeader";

export default function BatchProductionPage() {
  const router = useRouter();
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

  useEffect(() => {
    async function fetchData() {
      try {
        const [locRes, itmRes] = await Promise.all([
          fetch("/api/locations"),
          fetch("/api/inventory"),
        ]);
        if (locRes.ok) {
            const locData = await locRes.json();
            setLocations(locData);
            autoSelectLocation(locData);
        }
        if (itmRes.ok) setItems(await itmRes.json());
      } catch (err) {
        console.error("Failed to fetch dependencies", err);
        setGpsLoading(false);
      }
    }
    fetchData();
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
      const cafes = locData.filter(l => l.type === "CAFE");
      if (cafes.length === 1) {
          setLocationId(cafes[0].id);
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

              cafes.forEach(cafe => {
                  if (cafe.latitude && cafe.longitude) {
                      const d = getDistanceFromLatLonInKm(lat, lng, cafe.latitude, cafe.longitude);
                      if (d < minDistance) {
                          minDistance = d;
                          closest = cafe;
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
    if (outputItemId) {
        fetch(`/api/inventory/batch-recipes/${outputItemId}`)
            .then(res => res.json())
            .then(data => {
                if (data && data.items && data.items.length > 0) {
                    setCurrentRecipe(data);
                    if (outputQuantity !== "") {
                        recalculateInputs(data, Number(outputQuantity));
                    } else {
                        setOutputQuantity(data.baseOutputQuantity);
                        setInputs(data.items.map((i: any) => ({
                            inputItemId: i.inputItemId,
                            inputQuantity: i.quantityNeeded
                        })));
                    }
                    showAlert("Formula BATCH otomatis dimuat", { type: "success" });
                } else {
                    setCurrentRecipe(null);
                    setInputs([{ inputItemId: "", inputQuantity: 1 }]);
                }
            })
            .catch(console.error);
    } else {
        setCurrentRecipe(null);
        setInputs([{ inputItemId: "", inputQuantity: 1 }]);
    }
  // eslint-disable-next-exhaustive-deps
  }, [outputItemId]);

  const recalculateInputs = (recipe: any, targetQty: number) => {
      if (!recipe || targetQty <= 0) return;
      const multiplier = targetQty / recipe.baseOutputQuantity;
      setInputs(recipe.items.map((i: any) => ({
          inputItemId: i.inputItemId,
          inputQuantity: Number((i.quantityNeeded * multiplier).toFixed(2))
      })));
  };

  const handleOutputQuantityChange = (val: string) => {
      const num = val === "" ? "" : Number(val);
      setOutputQuantity(num);
      if (currentRecipe && num !== "") {
          recalculateInputs(currentRecipe, num);
      } else if (num === "") {
          setInputs(inputs.map(i => ({...i, inputQuantity: ""})));
      }
  };

  // SEMI_FINISHED items are valid batch production outputs (ingredients for recipes)
  const semiFinishedItems = items.filter(i => i.type === "SEMI_FINISHED");

  const handleAddInput = () => {
    setInputs([...inputs, { inputItemId: "", inputQuantity: 1 }]);
  };

  const handleRemoveInput = (index: number) => {
    setInputs(inputs.filter((_, i) => i !== index));
  };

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
      if (!locationId || !outputItemId || !outputQuantity) {
        throw new Error("Please fill out Location, Target Output, and Quantity.");
      }
      if (inputs.some(i => !i.inputItemId || Number(i.inputQuantity) <= 0)) {
        throw new Error("Ensure all materials are selected and quantities > 0.");
      }

      const res = await fetch("/api/inventory/batch-production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId,
          outputItemId,
          outputQuantity: Number(outputQuantity),
          inputs: inputs.map(i => ({
            inputItemId: i.inputItemId,
            inputQuantity: Number(i.inputQuantity),
          })),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to submit batch production");
      }

      showAlert("Batch production recorded successfully!", { type: "success" });
      
      // Reset form instead of route push for continuous use
      setOutputItemId("");
      setOutputQuantity("");
      setInputs([{ inputItemId: "", inputQuantity: 1 }]);
      setCurrentRecipe(null);
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 overflow-hidden">
      <PosPageHeader
        title="Batch Production"
        subtitle="Produce Semi-Finished Goods at Location"
      />

      <div className="flex-1 overflow-hidden flex flex-col md:flex-row w-full max-w-none">
          
        {/* LEFT PANE - Target Production Form */}
        <div className="w-full md:w-[400px] lg:w-[450px] border-r border-gray-200 bg-white flex flex-col h-full flex-shrink-0">
            <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-bbc-primary" />
                <h2 className="font-black text-gray-800">Target Output</h2>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5 space-y-6 bg-white">
                {error && (
                <div className="bg-red-50 text-red-700 p-4 border border-red-200 rounded-xl text-sm font-bold flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    {error}
                </div>
                )}

                <div className="space-y-4">
                    <div className="relative">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex flex-col">
                            <span className="flex items-center gap-2"><MapPinned className="w-4 h-4" /> Lokasi Produksi</span>
                        </label>
                        <select
                            required
                            value={locationId}
                            onChange={(e) => setLocationId(e.target.value)}
                            className="w-full border-2 border-gray-200 rounded-xl p-3 bg-gray-50 focus:bg-white focus:border-bbc-primary transition-colors font-bold outline-none appearance-none"
                        >
                            <option value="">-- Pilih Lokasi --</option>
                            {locations.map((loc) => (
                                <option key={loc.id} value={loc.id}>{loc.name} {loc.type === "CAFE" ? "(Cafe)" : "(Gudang)"}</option>
                            ))}
                        </select>
                        {gpsLoading && <span className="absolute right-4 top-9 text-[10px] font-bold text-bbc-primary bg-blue-100 px-2 py-0.5 rounded-full animate-pulse">GPS...</span>}
                    </div>

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">SKU Semi-Finished Good</label>
                        <select
                            required
                            value={outputItemId}
                            onChange={(e) => setOutputItemId(e.target.value)}
                            className="w-full border-2 border-gray-200 rounded-xl p-3 bg-gray-50 focus:bg-white focus:border-bbc-primary transition-colors font-bold outline-none"
                        >
                            <option value="">-- Pilih Hasil Produksi --</option>
                            {semiFinishedItems.map((item) => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                        </select>
                    </div>
                    
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">Jumlah Batch</label>
                        <div className="flex items-stretch gap-0">
                            <input
                                type="number"
                                min="1"
                                step="1"
                                required
                                placeholder="×"
                                value={outputQuantity !== "" && currentRecipe ? Math.round(Number(outputQuantity) / currentRecipe.baseOutputQuantity) : outputQuantity}
                                onChange={(e) => {
                                    const batches = Number(e.target.value) || 0;
                                    if (currentRecipe) {
                                        handleOutputQuantityChange(String(batches * currentRecipe.baseOutputQuantity));
                                    } else {
                                        handleOutputQuantityChange(e.target.value);
                                    }
                                }}
                                className="w-full border-2 border-r-0 border-gray-200 rounded-l-xl p-3.5 bg-gray-50 focus:bg-white focus:border-bbc-primary transition-colors font-black text-2xl outline-none text-center"
                            />
                            <div className="w-20 border-2 border-l-0 border-gray-200 rounded-r-xl bg-gray-100 flex items-center justify-center font-bold text-gray-500 uppercase text-xs">
                                batch
                            </div>
                        </div>
                        {/* Quick batch buttons */}
                        <div className="flex gap-2 mt-2">
                            {[1, 3, 5, 10, 15, 20].map(n => (
                                <button
                                    key={n}
                                    type="button"
                                    onClick={() => {
                                        if (currentRecipe) {
                                            handleOutputQuantityChange(String(n * currentRecipe.baseOutputQuantity));
                                        } else {
                                            handleOutputQuantityChange(String(n));
                                        }
                                    }}
                                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all active:scale-95 ${
                                        outputQuantity !== "" && currentRecipe && Math.round(Number(outputQuantity) / currentRecipe.baseOutputQuantity) === n
                                            ? "bg-bbc-primary text-white shadow"
                                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                    }`}
                                >
                                    ×{n}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {currentRecipe && outputQuantity !== "" && (
                    <div className="mt-4 bg-green-50/50 p-4 rounded-xl border border-green-200/50 text-center text-green-700">
                        <p className="font-bold text-sm">
                            {Math.round(Number(outputQuantity) / currentRecipe.baseOutputQuantity)} batch = {outputQuantity}g {semiFinishedItems.find(i => i.id === outputItemId)?.name}
                        </p>
                        <p className="text-xs font-medium opacity-80 mt-1">Bahan baku otomatis dihitung dari resep × jumlah batch.</p>
                    </div>
                )}
            </div>
            
            <div className="p-4 border-t border-gray-100 bg-white">
                <button
                    onClick={handleSubmit}
                    disabled={isLoading}
                    className="w-full bg-black text-white p-4 rounded-xl font-bold text-lg flex items-center justify-center shadow-lg hover:bg-gray-800 disabled:bg-gray-400 active:scale-95 transition-all"
                >
                    {isLoading ? (
                        <div className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/> Processing...</div>
                    ) : (
                        <><Save className="w-5 h-5 mr-2" /> Produce Batch</>
                    )}
                </button>
            </div>
        </div>

        {/* RIGHT PANE - Input Requirements Form */}
        <div className="flex-[2] bg-gray-50/50 flex flex-col h-full overflow-hidden">
            <div className="p-4 border-b border-gray-100 bg-white shadow-sm flex items-center gap-2 z-10 sticky top-0">
                <Beaker className="w-5 h-5 text-bbc-primary" />
                <h2 className="font-black text-gray-800">Materials Required (Inputs)</h2>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
                {outputItemId ? (
                    <div className="w-full max-w-4xl mx-auto space-y-4">
                        {inputs.map((input, idx) => (
                            <div key={idx} className="flex flex-col md:flex-row gap-3 p-5 bg-white border border-gray-200 rounded-2xl shadow-sm items-center hover:border-bbc-primary/30 transition-colors">
                            
                                <div className="flex-1 w-full relative">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider absolute -top-2.5 left-3 bg-white px-1">Material Name</label>
                                    <select
                                        required
                                        value={input.inputItemId}
                                        onChange={(e) => updateInput(idx, "inputItemId", e.target.value)}
                                        className="w-full border-2 border-gray-200 rounded-xl p-3.5 focus:border-bbc-primary outline-none font-bold text-gray-800 bg-transparent"
                                    >
                                        <option value="">-- Pilih Bahan --</option>
                                        {items.map((item) => (
                                            <option key={item.id} value={item.id}>{item.name}</option>
                                        ))}
                                    </select>
                                </div>
                                
                                <div className="w-full md:w-32 relative shrink-0">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider absolute -top-2.5 left-3 bg-white px-1">Qty</label>
                                    <input
                                        type="number" min="0" step="0.01" required placeholder="0.00"
                                        value={input.inputQuantity}
                                        onChange={(e) => updateInput(idx, "inputQuantity", e.target.value)}
                                        className={`w-full border-2 ${currentRecipe ? "border-green-300 bg-green-50 text-green-900 focus:border-green-500" : "border-gray-200 focus:border-bbc-primary text-gray-900"} rounded-xl p-3.5 font-black outline-none transition-colors text-center`}
                                    />
                                </div>

                                <div className="w-full md:w-16 flex items-center justify-center bg-gray-50 rounded-xl border border-gray-200 p-3.5 shrink-0">
                                    <span className="text-xs font-bold text-gray-500 uppercase overflow-hidden text-ellipsis">
                                        {input.inputItemId ? items.find(i => i.id === input.inputItemId)?.unit : "-"}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => handleRemoveInput(idx)}
                                    disabled={inputs.length === 1}
                                    className="w-full md:w-auto p-3.5 text-red-500 hover:bg-red-50 bg-white rounded-xl disabled:opacity-30 border border-transparent hover:border-red-200 transition-colors shrink-0 flex justify-center items-center"
                                >
                                    <Trash2 className="w-5 h-5" />
                                </button>
                            </div>
                        ))}

                        <button
                            type="button"
                            onClick={handleAddInput}
                            className="w-full py-5 border-2 border-dashed border-gray-300 text-gray-400 font-bold rounded-2xl flex items-center justify-center hover:bg-white hover:border-bbc-primary hover:text-bbc-primary transition-all mt-6 shadow-sm"
                        >
                            <Plus className="w-5 h-5 mr-2" /> Add Material Override manually
                        </button>
                    </div>
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 opacity-60">
                        <PackageCheck className="w-20 h-20 mb-4" />
                        <h3 className="font-bold text-xl text-gray-500">Select Target Output First</h3>
                        <p className="text-sm mt-2 max-w-sm text-center">Once you declare the target output on the left, this panel will populate with the required material ingredients.</p>
                    </div>
                )}
            </div>

        </div>

      </div>
    </div>
  );
}
