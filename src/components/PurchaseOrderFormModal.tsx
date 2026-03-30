"use client";

import { useState } from "react";
import { X, Plus, Trash2 } from "lucide-react";

type PurchaseOrderFormModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  locations: any[];
  inventoryItems: any[];
  suppliers: any[];
};

export default function PurchaseOrderFormModal({
  isOpen,
  onClose,
  onSuccess,
  locations,
  inventoryItems,
  suppliers,
}: PurchaseOrderFormModalProps) {
  const [supplierId, setSupplierId] = useState("");
  const [locationId, setLocationId] = useState("");
  
  const [items, setItems] = useState<any[]>([
    { inventoryItemId: "", quantity: 1, unitPrice: 0 }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleAddItem = () => {
    setItems([...items, { inventoryItemId: "", quantity: 1, unitPrice: 0 }]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: string, value: string | number) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const calculateTotal = () => {
    return items.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unitPrice)), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      // Validate
      if (!locationId) throw new Error("Please select a location.");
      if (items.some(i => !i.inventoryItemId)) throw new Error("Please select an item for all rows.");
      if (items.some(i => Number(i.quantity) <= 0 || Number(i.unitPrice) < 0)) throw new Error("Quantities must be > 0 and prices >= 0.");

      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId,
          supplierId,
          items: items.map(i => ({
            ...i,
            quantity: Number(i.quantity),
            unitPrice: Number(i.unitPrice),
          }))
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create PO");
      }

      setSupplierId("");
      setLocationId("");
      setItems([{ inventoryItemId: "", quantity: 1, unitPrice: 0 }]);
      onSuccess();
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-lg font-bold">New Purchase Order</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 flex-1 overflow-y-auto">
          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-1">Supplier Name</label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full border rounded-md px-3 py-2 bg-white"
              >
                <option value="">Select Supplier...</option>
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Receive At Location</label>
              <select
                required
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full border rounded-md px-3 py-2"
              >
                <option value="">Select Location...</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mb-2 flex justify-between items-end">
            <label className="block text-sm font-medium">Order Items</label>
            <button
              type="button"
              onClick={handleAddItem}
              className="text-sm text-bbc-primary flex items-center hover:text-bbc-primary/80"
            >
              <Plus className="w-4 h-4 mr-1" /> Add Row
            </button>
          </div>

          <div className="grid grid-cols-[1fr_6rem_8rem_2rem] gap-2 mb-1 px-2">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Item</span>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Qty</span>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Rp / Unit</span>
            <span />
          </div>

          <div className="space-y-2 mb-6">
            {items.map((item, index) => (
              <div key={index} className="grid grid-cols-[1fr_6rem_8rem_2rem] gap-2 items-center bg-gray-50 p-2 rounded-md">
                <select
                  required
                  value={item.inventoryItemId}
                  onChange={(e) => handleItemChange(index, "inventoryItemId", e.target.value)}
                  className="w-full border rounded-md px-2 py-1 text-sm bg-white"
                >
                  <option value="">Select Material...</option>
                  {inventoryItems.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name} ({inv.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={item.quantity}
                  onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                  className="w-full border rounded-md px-2 py-1 text-sm"
                  placeholder="Qty"
                />
                <input
                  type="number"
                  min="0"
                  required
                  value={item.unitPrice}
                  onChange={(e) => handleItemChange(index, "unitPrice", e.target.value)}
                  className="w-full border rounded-md px-2 py-1 text-sm"
                  placeholder="Rp/Unit"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveItem(index)}
                  disabled={items.length === 1}
                  className="p-1 text-red-500 hover:bg-red-100 rounded disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-4 border-t">
            <div className="mr-auto font-semibold text-lg flex items-center">
              Total: Rp {calculateTotal().toLocaleString("id-ID")}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-md mr-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 text-sm text-white bg-black hover:bg-gray-800 rounded-md disabled:bg-gray-400"
            >
              {isLoading ? "Creating..." : "Save PO"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
