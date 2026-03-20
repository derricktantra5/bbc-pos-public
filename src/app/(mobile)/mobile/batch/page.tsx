"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Save, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAlert } from "@/components/ui/AlertContext";

export default function BatchProductionPage() {
  const router = useRouter();
  const [locations, setLocations] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]); // ALL items

  const [locationId, setLocationId] = useState("");
  const [outputItemId, setOutputItemId] = useState("");
  const [outputQuantity, setOutputQuantity] = useState<number | "">("");

  const [inputs, setInputs] = useState<any[]>([{ inputItemId: "", inputQuantity: 1 }]);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const { showAlert } = useAlert();

  useEffect(() => {
    async function fetchData() {
      try {
        const [locRes, itmRes] = await Promise.all([
          fetch("/api/locations"),
          fetch("/api/inventory"), // Assuming this returns all items RAW and SEMI
        ]);
        if (locRes.ok) setLocations(await locRes.json());
        if (itmRes.ok) setItems(await itmRes.json());
      } catch (err) {
        console.error("Failed to fetch dependencies", err);
      }
    }
    fetchData();
  }, []);

  const rawItems = items.filter(i => i.type === "INGREDIENT");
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
      router.push("/pos");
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
        <Link href="/mobile" className="mr-4 p-1 hover:bg-white/20 rounded">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Batch Production</h1>
          <p className="text-xs opacity-80">Device 1 Mobile Features</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-6">
        {error && (
          <div className="bg-red-100 text-red-700 p-3 rounded-lg text-sm mb-4">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Lokasi Produksi</label>
            <select
              required
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="w-full border border-gray-300 rounded-lg p-3 bg-gray-50 focus:bg-white transition-colors"
            >
              <option value="">-- Pilih Lokasi --</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>{loc.name}</option>
              ))}
            </select>
          </div>

          <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
            <h2 className="font-semibold text-green-800 mb-3 flex items-center">
              <span className="bg-green-200 text-green-800 w-6 h-6 rounded-full flex items-center justify-center text-xs mr-2">1</span>
              Target Output (Semi-Finished)
            </h2>
            <div className="space-y-3">
              <select
                required
                value={outputItemId}
                onChange={(e) => setOutputItemId(e.target.value)}
                className="w-full border border-green-300 rounded-lg p-3 bg-white"
              >
                <option value="">-- Pilih Hasil Produksi --</option>
                {semiFinishedItems.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  required
                  placeholder="Jumlah (Qty)"
                  value={outputQuantity}
                  onChange={(e) => {
                  let val = e.target.value;
                  if (val.includes('-')) val = val.replace('-', '');
                  setOutputQuantity(val ? Number(val) : "");
                }}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'e') e.preventDefault();
                }}
                  className="w-full border border-green-300 rounded-lg p-3 bg-white"
                />
                <span className="text-sm font-medium text-green-700 whitespace-nowrap bg-green-100 px-3 py-3 rounded-lg">
                  {outputItemId ? semiFinishedItems.find(i => i.id === outputItemId)?.unit : "Unit"}
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold text-orange-800 flex items-center">
                <span className="bg-orange-200 text-orange-800 w-6 h-6 rounded-full flex items-center justify-center text-xs mr-2">2</span>
                Bahan Baku yang Dipakai
              </h2>
            </div>

            <div className="space-y-3">
              {inputs.map((input, idx) => (
                <div key={idx} className="flex flex-col gap-2 p-3 bg-white border border-orange-100 rounded-lg shadow-sm">
                  <div className="flex justify-between">
                    <select
                      required
                      value={input.inputItemId}
                      onChange={(e) => updateInput(idx, "inputItemId", e.target.value)}
                      className="flex-1 border border-gray-300 rounded-lg p-2 text-sm"
                    >
                      <option value="">-- Pilih Bahan --</option>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>{item.name} ({item.unit})</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveInput(idx)}
                      disabled={inputs.length === 1}
                      className="ml-2 p-2 text-red-500 bg-red-50 rounded-lg disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    required
                    placeholder="Jumlah Dipakai"
                    value={input.inputQuantity}
                    onChange={(e) => {
                      let val = e.target.value;
                      if (val.includes('-')) val = val.replace('-', '');
                      updateInput(idx, "inputQuantity", val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === '-' || e.key === 'e') e.preventDefault();
                    }}
                    className="w-full border border-gray-300 rounded-lg p-2 text-sm"
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddInput}
                className="w-full py-2 border-2 border-dashed border-orange-300 text-orange-700 font-medium rounded-lg flex items-center justify-center hover:bg-orange-100 transition-colors"
              >
                <Plus className="w-4 h-4 mr-2" /> Tambah Bahan Baku
              </button>
            </div>
          </div>
        </div>
      </form>

      <div className="p-4 bg-white border-t shrink-0">
        <button
          onClick={handleSubmit}
          disabled={isLoading}
          className="w-full bg-black text-white p-4 rounded-xl font-bold flex items-center justify-center shadow-lg hover:bg-gray-800 disabled:bg-gray-400 active:scale-95 transition-transform"
        >
          {isLoading ? (
            "Memproses..."
          ) : (
            <>
              <Save className="w-5 h-5 mr-2" /> Simpan Batch Production
            </>
          )}
        </button>
      </div>
    </div>
  );
}
