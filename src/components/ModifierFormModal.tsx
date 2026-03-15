"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

interface ModifierOption {
  name: string;
  priceDelta: number;
  grabPriceDelta?: number | null;
  gojekPriceDelta?: number | null;
}

export default function ModifierFormModal({ isOpen, onClose, onSuccess, initialData }: any) {
  const [name, setName] = useState("");
  const [options, setOptions] = useState<ModifierOption[]>([]);
  const [newOption, setNewOption] = useState<ModifierOption>({
    name: "",
    priceDelta: 0,
    grabPriceDelta: null,
    gojekPriceDelta: null
  });
  const [loading, setLoading] = useState(false);
  const { showAlert } = useAlert();

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      
      let parsedOptions: ModifierOption[] = [];
      try {
        if (Array.isArray(initialData.options)) {
            parsedOptions = initialData.options.map((opt: any) => 
                typeof opt === 'string' ? { name: opt, priceDelta: 0 } : {
                    name: opt.name,
                    priceDelta: Number(opt.priceDelta) || 0,
                    grabPriceDelta: opt.grabPriceDelta != null ? Number(opt.grabPriceDelta) : null,
                    gojekPriceDelta: opt.gojekPriceDelta != null ? Number(opt.gojekPriceDelta) : null,
                }
            );
        } else if (typeof initialData.options === 'string') {
            const parsed = JSON.parse(initialData.options);
            parsedOptions = parsed.map((opt: any) => 
                typeof opt === 'string' ? { name: opt, priceDelta: 0 } : {
                    name: opt.name,
                    priceDelta: Number(opt.priceDelta) || 0,
                    grabPriceDelta: opt.grabPriceDelta != null ? Number(opt.grabPriceDelta) : null,
                    gojekPriceDelta: opt.gojekPriceDelta != null ? Number(opt.gojekPriceDelta) : null,
                }
            );
        }
      } catch (e) {
        parsedOptions = [];
      }
      setOptions(parsedOptions);
    } else {
      setName("");
      setOptions([]);
    }
    setNewOption({ name: "", priceDelta: 0, grabPriceDelta: null, gojekPriceDelta: null });
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleUpdateOption = (index: number, field: keyof ModifierOption, value: any) => {
    const updated = [...options];
    updated[index] = { ...updated[index], [field]: value };
    setOptions(updated);
  };

  const handleAddOption = () => {
    if (newOption.name.trim()) {
      setOptions([...options, { ...newOption, name: newOption.name.trim() }]);
      setNewOption({ name: "", priceDelta: 0, grabPriceDelta: null, gojekPriceDelta: null });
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
        body: JSON.stringify({ name, options })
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
      <div className="bg-white bg-texture-light border border-gray-300 rounded-xl shadow-lg w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-800">
            {initialData ? "Edit Modifier" : "Add Modifier"}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>

        <div className="p-6 overflow-y-auto w-full">
            <form id="modifier-form" onSubmit={handleSubmit} className="space-y-6">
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

                <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                    <label className="block text-sm font-medium text-gray-700 mb-3">Options Configured</label>
                    
                    <div className="space-y-3 mb-4">
                        {options.map((opt, i) => (
                            <div key={i} className="grid grid-cols-12 gap-2 items-center bg-white border border-gray-200 px-3 py-2 rounded-lg text-sm">
                                <div className="col-span-3">
                                    <label className="text-xs text-gray-500 block mb-1">Option Name</label>
                                    <input
                                        type="text"
                                        value={opt.name}
                                        onChange={(e) => handleUpdateOption(i, 'name', e.target.value)}
                                        className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-bbc-primary"
                                        placeholder="Name"
                                        required
                                    />
                                </div>
                                <div className="col-span-3">
                                    <label className="text-xs text-gray-500 block mb-1">Base Add (Rp)</label>
                                    <input
                                        type="number"
                                        value={opt.priceDelta === 0 ? '' : opt.priceDelta}
                                        onChange={(e) => handleUpdateOption(i, 'priceDelta', Number(e.target.value))}
                                        className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-bbc-primary"
                                        placeholder="0"
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="text-xs text-gray-500 block mb-1">Grab Add</label>
                                    <input
                                        type="number"
                                        value={opt.grabPriceDelta ?? ''}
                                        onChange={(e) => handleUpdateOption(i, 'grabPriceDelta', e.target.value ? Number(e.target.value) : null)}
                                        className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-bbc-primary"
                                        placeholder="0"
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="text-xs text-gray-500 block mb-1">Gojek Add</label>
                                    <input
                                        type="number"
                                        value={opt.gojekPriceDelta ?? ''}
                                        onChange={(e) => handleUpdateOption(i, 'gojekPriceDelta', e.target.value ? Number(e.target.value) : null)}
                                        className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-bbc-primary"
                                        placeholder="0"
                                    />
                                </div>
                                <div className="col-span-2 flex justify-end items-end h-full py-1">
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveOption(i)}
                                        className="text-red-500 hover:text-red-700 p-2 border border-red-100 rounded bg-red-50"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                        {options.length === 0 && (
                            <p className="text-sm text-gray-500 italic text-center py-4 bg-white border border-gray-200 rounded-lg">No options added yet.</p>
                        )}
                    </div>

                    <div className="pt-4 border-t border-gray-200">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Add New Option</label>
                        <div className="grid grid-cols-12 gap-2 items-end">
                            <div className="col-span-3">
                                <input
                                    type="text"
                                    value={newOption.name}
                                    onChange={(e) => setNewOption({ ...newOption, name: e.target.value })}
                                    onKeyDown={(e) => { if(e.key === 'Enter') { e.preventDefault(); handleAddOption(); } }}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary text-sm"
                                    placeholder="Option Name"
                                />
                            </div>
                            <div className="col-span-3">
                                <input
                                    type="number"
                                    value={newOption.priceDelta || ''}
                                    onChange={(e) => setNewOption({ ...newOption, priceDelta: Number(e.target.value) })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary text-sm"
                                    placeholder="Base +Rp"
                                />
                            </div>
                            <div className="col-span-2">
                                <input
                                    type="number"
                                    value={newOption.grabPriceDelta ?? ''}
                                    onChange={(e) => setNewOption({ ...newOption, grabPriceDelta: e.target.value ? Number(e.target.value) : null })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary text-sm"
                                    placeholder="Grab +Rp"
                                />
                            </div>
                            <div className="col-span-2">
                                <input
                                    type="number"
                                    value={newOption.gojekPriceDelta ?? ''}
                                    onChange={(e) => setNewOption({ ...newOption, gojekPriceDelta: e.target.value ? Number(e.target.value) : null })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary text-sm"
                                    placeholder="Gojek +Rp"
                                />
                            </div>
                            <div className="col-span-2">
                                <button
                                    type="button"
                                    onClick={handleAddOption}
                                    className="w-full h-[38px] flex items-center justify-center gap-1 bg-bbc-primary text-white rounded-lg hover:bg-opacity-90"
                                >
                                    <Plus className="w-4 h-4" /> Add
                                </button>
                            </div>
                        </div>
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
              className="px-4 py-2 bg-bbc-primary text-white rounded-lg shadow-md active:scale-95 transition-all duration-150 font-medium disabled:opacity-50"
            >
              {loading ? "Saving..." : "Save Modifier"}
            </button>
        </div>
      </div>
    </div>
  );
}
