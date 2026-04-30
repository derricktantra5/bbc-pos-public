"use client";

import { useState, useEffect } from "react";
import { X, Plus, Trash2, AlertTriangle } from "lucide-react";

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
    { inventoryItemId: "", quantity: 1, unitPrice: 0, unit: "" }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [locationWarning, setLocationWarning] = useState("");

  // Reset on open — pre-select WAREHOUSE (Five Grams) as default location
  useEffect(() => {
    if (isOpen) {
      const warehouseLoc = locations.find((l) => l.type === "WAREHOUSE");
      setSupplierId("");
      setLocationId(warehouseLoc?.id ?? "");
      setItems([{ inventoryItemId: "", quantity: 1, unitPrice: 0, unit: "" }]);
      setError("");
      setLocationWarning("");
    }
  }, [isOpen, locations]);

  if (!isOpen) return null;

  const handleAddItem = () => {
    setItems([...items, { inventoryItemId: "", quantity: 1, unitPrice: 0, unit: "" }]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: string, value: string | number) => {
    const newItems = [...items];

    if (field === "inventoryItemId") {
      const selected = inventoryItems.find((inv) => inv.id === value);
      if (selected) {
        // Auto-fill unit price from averageCost × unitsPerPkg
        const suggestedPrice = Math.round((selected.averageCost ?? 0) * (selected.unitsPerPkg ?? 1));
        newItems[index].unitPrice = suggestedPrice;
        newItems[index].unit = (selected as any).purchaseUnit ?? selected.unit ?? "";

        // Auto-set location if not yet chosen
        if (!locationId && selected.deliveryTarget) {
          const matchedLoc = locations.find(
            (l) => l.type === selected.deliveryTarget
          );
          if (matchedLoc) setLocationId(matchedLoc.id);
        }

        // Warn if mixed delivery targets across items
        const targets = newItems
          .filter((it) => it.inventoryItemId)
          .map((it) => {
            const inv = inventoryItems.find((i) => i.id === it.inventoryItemId);
            return inv?.deliveryTarget ?? "WAREHOUSE";
          });
        const selectedTarget = selected.deliveryTarget ?? "WAREHOUSE";
        const allTargets = [...targets, selectedTarget];
        const unique = allTargets.filter((v, i, a) => a.indexOf(v) === i);
        setLocationWarning(
          unique.length > 1
            ? "⚠️ Item memiliki delivery target berbeda (CAFE & WAREHOUSE). Pastikan lokasi sudah benar."
            : ""
        );
      }
    }

    newItems[index][field] = value;
    setItems(newItems);
  };

  const calculateTotal = () =>
    items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      if (!supplierId) throw new Error("Pilih supplier terlebih dahulu.");
      if (!locationId) throw new Error("Pilih lokasi tujuan terima.");
      if (items.some((i) => !i.inventoryItemId)) throw new Error("Pilih bahan untuk semua baris.");
      if (items.some((i) => Number(i.quantity) <= 0)) throw new Error("Quantity harus lebih dari 0.");
      if (items.some((i) => Number(i.unitPrice) < 0)) throw new Error("Harga tidak boleh negatif.");

      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId,
          supplierId,
          items: items.map((i) => ({
            inventoryItemId: i.inventoryItemId,
            quantity: Number(i.quantity),
            unitPrice: Number(i.unitPrice),
          })),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Gagal membuat PO");
      }

      onSuccess();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b">
          <h2 className="text-lg font-bold text-gray-900">New Purchase Order</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex-1 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {locationWarning && (
            <div className="p-3 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg text-sm flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              {locationWarning}
            </div>
          )}

          {/* Supplier & Location */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Supplier <span className="text-red-500">*</span></label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/30"
              >
                <option value="">Pilih Supplier...</option>
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>{sup.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Tujuan Terima <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/30"
              >
                <option value="">Pilih Lokasi...</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>{loc.name}</option>
                ))}
              </select>
              <p className="text-xs text-gray-400 mt-1">Auto-set dari delivery target item</p>
            </div>
          </div>

          {/* Items */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-semibold text-gray-700">Item Pesanan</label>
              <button
                type="button"
                onClick={handleAddItem}
                className="text-sm text-bbc-primary flex items-center gap-1 hover:text-bbc-primary/80"
              >
                <Plus className="w-4 h-4" /> Tambah Baris
              </button>
            </div>

            <div className="grid grid-cols-[1fr_7rem_9rem_2rem] gap-2 mb-1 px-1">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Bahan</span>
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Qty</span>
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Harga/Unit</span>
              <span />
            </div>

            <div className="space-y-2">
              {items.map((item, index) => (
                <div key={index} className="grid grid-cols-[1fr_7rem_9rem_2rem] gap-2 items-center bg-gray-50 p-2 rounded-lg border border-gray-100">
                  <select
                    required
                    value={item.inventoryItemId}
                    onChange={(e) => handleItemChange(index, "inventoryItemId", e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-bbc-primary/40"
                  >
                    <option value="">Pilih bahan...</option>
                    {inventoryItems.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.name} ({(inv as any).purchaseUnit ?? inv.unit})
                      </option>
                    ))}
                  </select>

                  {/* Qty + unit label */}
                  <div className="relative">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={item.quantity}
                      onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                      className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm pr-1 focus:outline-none focus:ring-1 focus:ring-bbc-primary/40"
                      placeholder="Qty"
                    />
                    {item.unit && (
                      <span className="absolute -bottom-4 left-0 text-[10px] text-gray-400 font-medium">
                        {item.unit}
                      </span>
                    )}
                  </div>

                  {/* Unit price with auto-fill hint */}
                  <input
                    type="number"
                    min="0"
                    required
                    value={item.unitPrice}
                    onChange={(e) => handleItemChange(index, "unitPrice", e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-bbc-primary/40"
                    placeholder="Rp/Unit"
                  />

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(index)}
                    disabled={items.length === 1}
                    className="p-1 text-red-400 hover:bg-red-100 rounded disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-400 mt-2">Harga/Unit otomatis terisi dari harga rata-rata terakhir. Ubah jika harga berubah.</p>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex justify-between items-center bg-gray-50 rounded-b-xl">
          <div className="font-bold text-gray-800">
            Total: <span className="text-bbc-primary">Rp {calculateTotal().toLocaleString("id-ID")}</span>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-200 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              form=""
              disabled={isLoading}
              onClick={handleSubmit as any}
              className="px-5 py-2 text-sm text-white bg-bbc-primary hover:bg-bbc-primary/90 rounded-lg font-semibold shadow-sm disabled:opacity-50"
            >
              {isLoading ? "Menyimpan..." : "Simpan PO"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
