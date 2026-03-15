"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function ModifierFormModal({ isOpen, onClose, onSuccess, initialData }: any) {
  const [name, setName] = useState("");
  const [priceDelta, setPriceDelta] = useState<number>(0);
  const [options, setOptions] = useState<string[]>([]);
  const [newOption, setNewOption] = useState("");
  const [loading, setLoading] = useState(false);
  const { showAlert } = useAlert();

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setPriceDelta(initialData.priceDelta);
      try {
        setOptions(JSON.parse(initialData.options));
      } catch (e) {
        setOptions([]);
      }
    } else {
      setName("");
      setPriceDelta(0);
      setOptions([]);
    }
    setNewOption("");
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleAddOption = () => {
    if (newOption.trim() && !options.includes(newOption.trim())) {
      setOptions([...options, newOption.trim()]);
      setNewOption("");
    }
  };

  const handleRemoveOption = (index: number) => {
    setOptions(options.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (options.length === 0) {
      showAlert("Please add at least one option", { type: "warning" });
      return;
    }

    setLoading(true);

    try {
      const url = initialData ? `/api/modifiers/${initialData.id}` : "/api/modifiers";
      const method = initialData ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, options, priceDelta: Number(priceDelta) })
      });

      if (!res.ok) throw new Error("Failed to save");
      
      onSuccess();
      onClose();
    } catch (error) {
      showAlert("Error saving modifier", { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white bg-texture-light border border-gray-300 rounded-xl shadow-lg w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-800">
            {initialData ? "Edit Modifier" : "Add Modifier"}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>

        <div className="p-6 overflow-y-auto">
            <form id="modifier-form" onSubmit={handleSubmit} className="space-y-5">
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Modifier Name</label>
                <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary"
                placeholder="e.g. Sugar Level"
                />
            </div>

            <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Price Delta (Rp) <span className="text-xs text-gray-500 font-normal ml-1">Optional additive price</span></label>
                <input
                type="number"
                value={priceDelta}
                onChange={(e) => setPriceDelta(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary"
                placeholder="0"
                />
            </div>

            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <label className="block text-sm font-medium text-gray-700 mb-2">Options</label>
                <div className="flex gap-2 mb-3">
                    <input
                        type="text"
                        value={newOption}
                        onChange={(e) => setNewOption(e.target.value)}
                        onKeyDown={(e) => { if(e.key === 'Enter') { e.preventDefault(); handleAddOption(); } }}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary text-sm"
                        placeholder="e.g. Normal, Less, Extra..."
                    />
                    <button
                        type="button"
                        onClick={handleAddOption}
                        className="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                    >
                        <Plus className="w-4 h-4" />
                    </button>
                </div>
                
                <div className="space-y-2">
                    {options.map((opt, i) => (
                        <div key={i} className="flex justify-between items-center bg-white border border-gray-200 px-3 py-2 rounded-lg text-sm">
                            <span className="font-medium text-gray-700">{opt}</span>
                            <button
                                type="button"
                                onClick={() => handleRemoveOption(i)}
                                className="text-red-500 hover:text-red-700 p-1"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                    {options.length === 0 && (
                        <p className="text-sm text-gray-500 italic text-center py-2">No options added yet.</p>
                    )}
                </div>
            </div>
            </form>
        </div>

        <div className="p-4 border-t border-gray-200 flex justify-end space-x-3 bg-gray-50">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="modifier-form"
              disabled={loading}
              className="px-4 py-2 bg-bbc-primary text-white rounded-lg shadow-md active:scale-95 transition-all duration-150 font-medium disabled:opacity-50 transition-colors"
            >
              {loading ? "Saving..." : "Save Modifier"}
            </button>
        </div>
      </div>
    </div>
  );
}
