"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Search, Plus, X, PackageCheck, Truck, Warehouse } from "lucide-react";
import Link from "next/link";
import { useAlert } from "@/components/ui/AlertContext";

type InventoryItem = {
  id: string;
  name: string;
  type: string;
  unit: string;
  purchaseUnit: string | null;
  averageCost: number;
  supplierId: string | null;
  unitsPerPkg?: number;
};

type Supplier = { id: string; name: string };

type CartLine = {
  inventoryItemId: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
};

type Location = { id: string; name: string; type: string };

type Mode = "supplier" | "gudang";

// Shortcut presets — name must match inventory_items.name exactly
const PASTRY_SHORTCUTS: { label: string; itemName: string; quantity: number; unitPrice: number; emoji: string }[] = [
  { label: "Dubai Chewy", itemName: "Chewy Dubai Cookie", quantity: 1, unitPrice: 35000, emoji: "🍪" },
  { label: "Butter Tteok", itemName: "Butter Tteok", quantity: 1, unitPrice: 33500, emoji: "🍡" },
  { label: "Butter Tteok Coklat", itemName: "Butter Tteok Coklat", quantity: 1, unitPrice: 38500, emoji: "🍫" },
  { label: "Banana Bread (1 loyang)", itemName: "Banana Bread", quantity: 10, unitPrice: 20000, emoji: "🍌" },
];

export default function DirectReceivePage() {
  const { showAlert } = useAlert();
  // Default to "gudang" — the common case is internal restock from gudang to cafe.
  // User toggles to "supplier" only when a supplier delivery actually arrived.
  const [mode, setMode] = useState<Mode>("gudang");
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [locationId, setLocationId] = useState(""); // destination (cafe for both modes typically)
  const [sourceLocationId, setSourceLocationId] = useState(""); // gudang mode only
  const [supplierId, setSupplierId] = useState(""); // supplier mode only
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [backdate, setBackdate] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/inventory").then(r => r.json()),
      fetch("/api/locations").then(r => r.json()),
      fetch("/api/suppliers").then(r => r.json()),
    ]).then(([invs, locs, sups]: [any[], any[], any[]]) => {
      setItems(invs.filter(i => i.type !== "SEMI_FINISHED"));
      setLocations(locs);
      setSuppliers(sups);
      const cafe = locs.find(l => l.type === "CAFE");
      const warehouse = locs.find(l => l.type === "WAREHOUSE");
      if (cafe) setLocationId(cafe.id);
      else if (locs.length > 0) setLocationId(locs[0].id);
      if (warehouse) setSourceLocationId(warehouse.id);
    }).catch(console.error);
  }, []);

  const itemsForSupplier = supplierId
    ? items.filter(i => i.supplierId === supplierId)
    : [];

  // In supplier mode, filter by supplier; in gudang mode, show all items
  const searchable = mode === "supplier" ? itemsForSupplier : items;
  const filtered = (mode === "gudang" || supplierId) && search.trim()
    ? searchable.filter(i => i.name.toLowerCase().includes(search.toLowerCase())).slice(0, 15)
    : [];

  useEffect(() => {
    if (mode !== "supplier") return;
    if (cart.length > 0 && supplierId && cart.some(c => {
      const inv = items.find(i => i.id === c.inventoryItemId);
      return inv && inv.supplierId !== supplierId;
    })) {
      setCart([]);
      setSearch("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId, mode]);

  const switchMode = () => {
    setMode(mode === "gudang" ? "supplier" : "gudang");
    setCart([]);
    setSupplierId("");
    setSearch("");
    setInvoiceNumber("");
    setNotes("");
    setBackdate("");
  };

  const resetAfterSubmit = () => {
    setCart([]);
    setSupplierId("");
    setSearch("");
    setInvoiceNumber("");
    setNotes("");
    setBackdate("");
  };

  const addItemToCart = (it: InventoryItem) => {
    if (cart.some(c => c.inventoryItemId === it.id)) {
      showAlert(`${it.name} sudah ada di list`, { type: "info" });
      return;
    }
    setCart([
      ...cart,
      {
        inventoryItemId: it.id,
        name: it.name,
        unit: it.purchaseUnit || it.unit,
        quantity: 1,
        unitPrice: Math.round((it.averageCost || 0) * ((it as any).unitsPerPkg || 1)),
      },
    ]);
    setSearch("");
  };

  const addShortcut = (s: typeof PASTRY_SHORTCUTS[number]) => {
    const inv = items.find(i => i.name === s.itemName);
    if (!inv) {
      showAlert(`Item "${s.itemName}" belum ada di inventory`, { type: "error" });
      return;
    }
    if (mode === "supplier") {
      if (supplierId && inv.supplierId !== supplierId) {
        const supName = suppliers.find(sup => sup.id === inv.supplierId)?.name || "supplier lain";
        showAlert(`${s.itemName} terdaftar di ${supName}, bukan supplier yg dipilih.`, { type: "error" });
        return;
      }
      if (!supplierId && inv.supplierId) setSupplierId(inv.supplierId);
    }
    if (cart.some(c => c.inventoryItemId === inv.id)) {
      setCart(cart.map(c => c.inventoryItemId === inv.id ? { ...c, quantity: c.quantity + s.quantity } : c));
      return;
    }
    setCart([
      ...cart,
      { inventoryItemId: inv.id, name: inv.name, unit: inv.purchaseUnit || inv.unit, quantity: s.quantity, unitPrice: s.unitPrice },
    ]);
  };

  const updateLine = (id: string, patch: Partial<CartLine>) => {
    setCart(cart.map(c => c.inventoryItemId === id ? { ...c, ...patch } : c));
  };

  const removeLine = (id: string) => {
    setCart(cart.filter(c => c.inventoryItemId !== id));
  };

  const total = cart.reduce((s, c) => s + c.quantity * c.unitPrice, 0);

  const submit = async () => {
    if (!locationId) {
      showAlert("Pilih lokasi tujuan dulu", { type: "error" });
      return;
    }
    if (cart.length === 0) {
      showAlert("Belum ada item yang ditambahkan", { type: "error" });
      return;
    }
    setSubmitting(true);
    try {
      if (mode === "supplier") {
        if (!supplierId) {
          showAlert("Pilih supplier dulu", { type: "error" });
          setSubmitting(false);
          return;
        }
        const res = await fetch("/api/inventory/direct-receive", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            locationId,
            supplierId,
            invoiceNumber: invoiceNumber.trim() || undefined,
            notes: notes.trim() || undefined,
            date: backdate ? new Date(backdate).toISOString() : undefined,
            items: cart.map(c => ({ inventoryItemId: c.inventoryItemId, quantity: c.quantity, unitPrice: c.unitPrice })),
          }),
        });
        if (!res.ok) {
          const b = await res.json();
          throw new Error(b.error || "Gagal terima barang");
        }
        showAlert(`✅ Terima ${cart.length} item dari supplier berhasil!`, { type: "success" });
      } else {
        // gudang mode
        if (!sourceLocationId) {
          showAlert("Pilih gudang sumber dulu", { type: "error" });
          setSubmitting(false);
          return;
        }
        if (sourceLocationId === locationId) {
          showAlert("Gudang sumber dan tujuan tidak boleh sama", { type: "error" });
          setSubmitting(false);
          return;
        }
        const res = await fetch("/api/inventory/transfers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fromLocationId: sourceLocationId,
            toLocationId: locationId,
            date: backdate ? new Date(backdate).toISOString() : undefined,
            autoReceive: true,
            items: cart.map(c => ({ inventoryItemId: c.inventoryItemId, quantity: c.quantity })),
          }),
        });
        if (!res.ok) {
          const b = await res.json();
          throw new Error(b.error || "Gagal transfer barang");
        }
        const body = await res.json();
        const shortfalls = body?.shortfalls ?? [];
        if (shortfalls.length > 0) {
          showAlert(`Transfer berhasil sebagian. ${shortfalls.length} item kurang di gudang — cek WA grup.`, { type: "warning" });
        } else {
          showAlert(`✅ Transfer ${cart.length} item dari gudang berhasil!`, { type: "success" });
        }
      }
      resetAfterSubmit();
    } catch (e: any) {
      showAlert(e.message, { type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white max-w-md mx-auto relative shadow-lg">
      <header className={`text-white p-4 flex items-center shadow-md shrink-0 ${mode === "gudang" ? "bg-blue-600" : "bg-orange-600"}`}>
        <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded-full">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1 flex items-center gap-2">
          {mode === "gudang" ? <Warehouse className="w-6 h-6 flex-shrink-0" /> : <Truck className="w-6 h-6 flex-shrink-0" />}
          <div>
            <h1 className="font-bold text-lg leading-none">{mode === "gudang" ? "DARI GUDANG" : "DARI SUPPLIER"}</h1>
            <p className="text-xs opacity-80">{mode === "gudang" ? "Transfer internal, no kas" : "Beli dari luar, kas keluar"}</p>
          </div>
        </div>
        <button onClick={switchMode} className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap">
          Ganti ke {mode === "gudang" ? "Supplier" : "Gudang"}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto bg-gray-50 pb-32">
        <div className="p-4 space-y-4">
          {mode && (
            <>
              {/* Destination Location picker */}
              <div className="bg-white rounded-xl p-3 border shadow-sm">
                <label className="block text-[11px] font-bold text-gray-500 uppercase mb-2">Lokasi Tujuan</label>
                <select
                  value={locationId}
                  onChange={e => setLocationId(e.target.value)}
                  className="w-full border p-3 rounded-lg bg-gray-50 outline-none"
                >
                  <option value="">-- Pilih Lokasi --</option>
                  {locations.map(l => (
                    <option key={l.id} value={l.id}>{l.name} ({l.type})</option>
                  ))}
                </select>
              </div>

              {mode === "gudang" && (
                <div className="bg-blue-50 rounded-xl p-3 border border-blue-200 shadow-sm">
                  <label className="block text-[11px] font-bold text-blue-700 uppercase mb-2">Gudang Sumber <span className="text-red-500">*</span></label>
                  <select
                    value={sourceLocationId}
                    onChange={e => setSourceLocationId(e.target.value)}
                    className="w-full border p-3 rounded-lg bg-white outline-none"
                  >
                    <option value="">-- Pilih Gudang --</option>
                    {locations.filter(l => l.id !== locationId).map(l => (
                      <option key={l.id} value={l.id}>{l.name} ({l.type})</option>
                    ))}
                  </select>
                </div>
              )}

              {mode === "supplier" && (
                <div className="bg-white rounded-xl p-3 border shadow-sm">
                  <label className="block text-[11px] font-bold text-gray-500 uppercase mb-2">Supplier <span className="text-red-500">*</span></label>
                  <select
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value)}
                    className="w-full border p-3 rounded-lg bg-gray-50 outline-none"
                  >
                    <option value="">-- Pilih Supplier --</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  {supplierId && (
                    <p className="text-[10px] text-gray-500 mt-1">
                      {itemsForSupplier.length} item terdaftar di supplier ini.
                    </p>
                  )}
                </div>
              )}

              {/* Pastry shortcuts — supplier mode only */}
              {mode === "supplier" && (
                <div className="bg-white rounded-xl p-3 border shadow-sm">
                  <p className="text-[11px] font-bold text-gray-500 uppercase mb-2">Shortcut Pastry</p>
                  <div className="grid grid-cols-2 gap-2">
                    {PASTRY_SHORTCUTS.map(s => (
                      <button
                        key={s.itemName}
                        type="button"
                        onClick={() => addShortcut(s)}
                        className="bg-bbc-primary/5 hover:bg-bbc-primary/10 border-2 border-bbc-primary/30 text-bbc-primary p-3 rounded-lg font-bold text-sm flex flex-col items-start active:scale-95 transition-transform"
                      >
                        <span className="text-xl">{s.emoji}</span>
                        <span className="text-[12px] mt-1 leading-tight">{s.label}</span>
                        <span className="text-[10px] text-gray-500 font-medium">+{s.quantity} @ Rp {s.unitPrice.toLocaleString("id-ID")}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Search bar */}
              {(mode === "gudang" || supplierId) && (
                <div className="bg-white rounded-xl p-3 border shadow-sm">
                  <p className="text-[11px] font-bold text-gray-500 uppercase mb-2">
                    {mode === "supplier" ? "Tambah Item Lain (dari supplier yg dipilih)" : "Tambah Item"}
                  </p>
                  <div className="relative">
                    <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Cari nama item..."
                      className="w-full border p-3 pl-10 rounded-lg bg-gray-50 outline-none"
                    />
                  </div>
                  {filtered.length > 0 && (
                    <div className="mt-2 max-h-60 overflow-y-auto border rounded-lg divide-y">
                      {filtered.map(it => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => addItemToCart(it)}
                          className="w-full p-3 text-left hover:bg-gray-50 flex justify-between items-center"
                        >
                          <div>
                            <div className="font-semibold text-sm text-gray-800">{it.name}</div>
                            <div className="text-[10px] text-gray-500 uppercase">{it.purchaseUnit || it.unit}</div>
                          </div>
                          <Plus className="w-5 h-5 text-bbc-primary" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Cart lines */}
              {cart.length > 0 && (
                <div className="bg-white rounded-xl p-3 border shadow-sm">
                  <p className="text-[11px] font-bold text-gray-500 uppercase mb-2">Items ({cart.length})</p>
                  <div className="space-y-2">
                    {cart.map(c => (
                      <div key={c.inventoryItemId} className="border rounded-lg p-3 bg-gray-50">
                        <div className="flex justify-between items-start gap-2 mb-2">
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-sm text-gray-900 truncate">{c.name}</div>
                            <div className="text-[10px] text-gray-500 uppercase">{c.unit}</div>
                          </div>
                          <button onClick={() => removeLine(c.inventoryItemId)} className="text-red-500 p-1 hover:bg-red-50 rounded">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className={mode === "supplier" ? "grid grid-cols-2 gap-2" : ""}>
                          <div>
                            <label className="text-[10px] text-gray-500 uppercase font-bold">Qty</label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={c.quantity}
                              onChange={e => updateLine(c.inventoryItemId, { quantity: Number(e.target.value) || 0 })}
                              className="w-full border p-2 rounded text-center font-mono font-bold"
                            />
                          </div>
                          {mode === "supplier" && (
                            <div>
                              <label className="text-[10px] text-gray-500 uppercase font-bold">Harga / unit</label>
                              <input
                                type="number"
                                min="0"
                                value={c.unitPrice}
                                onChange={e => updateLine(c.inventoryItemId, { unitPrice: Number(e.target.value) || 0 })}
                                className="w-full border p-2 rounded text-right font-mono font-bold"
                              />
                            </div>
                          )}
                        </div>
                        {mode === "supplier" && (
                          <div className="text-right text-xs font-bold text-bbc-primary mt-2">
                            Subtotal: Rp {(c.quantity * c.unitPrice).toLocaleString("id-ID")}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Supplier-only extras */}
              {mode === "supplier" && cart.length > 0 && (
                <>
                  <div className="bg-white rounded-xl p-3 border shadow-sm">
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-2">No. Invoice / Surat Jalan (opsional)</label>
                    <input
                      type="text"
                      value={invoiceNumber}
                      onChange={e => setInvoiceNumber(e.target.value)}
                      placeholder="mis. INV-2026-001 atau No SJ"
                      className="w-full border p-3 rounded-lg bg-gray-50 outline-none text-sm"
                    />
                  </div>
                  <div className="bg-white rounded-xl p-3 border shadow-sm">
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-2">Catatan (opsional)</label>
                    <textarea
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="Catatan pengiriman..."
                      rows={2}
                      className="w-full border p-3 rounded-lg bg-gray-50 outline-none text-sm"
                    />
                  </div>
                </>
              )}

              {/* Backdate (both modes) */}
              {cart.length > 0 && (
                <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 shadow-sm">
                  <label className="block text-[11px] font-bold text-amber-700 uppercase mb-2">Tanggal Penerimaan (opsional)</label>
                  <input
                    type="datetime-local"
                    value={backdate}
                    onChange={e => setBackdate(e.target.value)}
                    className="w-full border p-3 rounded-lg bg-white outline-none text-sm"
                  />
                  <p className="text-[10px] text-amber-700 mt-1">Kosongkan untuk pakai waktu sekarang. Isi kalau barang sudah datang sebelumnya tapi lupa input — supaya opname yang akan datang gak misread sebagai gain.</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Sticky bottom bar */}
      {mode && cart.length > 0 && (
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md p-3 bg-white border-t shadow-lg space-y-2">
          {mode === "supplier" && (
            <div className="flex justify-between items-center px-2 text-sm">
              <span className="text-gray-500 font-semibold">Total</span>
              <span className="font-mono font-black text-lg text-bbc-primary">Rp {total.toLocaleString("id-ID")}</span>
            </div>
          )}
          <button
            onClick={submit}
            disabled={submitting}
            className={`w-full text-white p-4 rounded-xl font-bold flex justify-center items-center shadow-lg disabled:opacity-50 active:scale-95 transition-transform ${mode === "gudang" ? "bg-blue-600 hover:bg-blue-700" : "bg-orange-600 hover:bg-orange-700"}`}
          >
            {submitting ? "Menyimpan..." : (
              <>
                <PackageCheck className="w-5 h-5 mr-2" />
                {mode === "gudang" ? "Konfirmasi Transfer" : "Terima dari Supplier"}
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
