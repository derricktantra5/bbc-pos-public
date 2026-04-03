"use client";

import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Save, Plus, Trash2, GitCompareArrows } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAlert } from "@/components/ui/AlertContext";

export default function StockTransferPage() {
  const searchParams = useSearchParams();

  const [locations, setLocations] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);

  const [fromLocationId, setFromLocationId] = useState("");
  const [toLocationId, setToLocationId] = useState("");
  const [items, setItems] = useState<any[]>([{ inventoryItemId: "", quantity: 1 }]);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"request" | "list">("request");
  const autoFillTriggered = useRef(false);
  const { showAlert } = useAlert();

  const fetchData = async () => {
    try {
      const [locRes, invRes, transRes] = await Promise.all([
        fetch("/api/locations"),
        fetch("/api/inventory"),
        fetch("/api/inventory/transfers"),
      ]);
      if (locRes.ok) setLocations(await locRes.json());
      if (invRes.ok) setInventoryItems(await invRes.json());
      if (transRes.ok) setTransfers(await transRes.json());
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
    const storedLoc = localStorage.getItem("bbc_pos_location_id");
    if (storedLoc) setToLocationId(storedLoc);
  }, []);

  // Apply URL params from opname redirect
  useEffect(() => {
    if (!locations.length) return;
    const fromParam = searchParams.get("from");
    const refillBuffer = searchParams.get("refillBuffer");

    const toParam = searchParams.get("to");
    const warehouse = locations.find(l => l.type === "WAREHOUSE");

    if (toParam) {
      setToLocationId(toParam);
      if (warehouse) setFromLocationId(warehouse.id);
    } else if (fromParam) {
      setFromLocationId(fromParam);
    }

    if (refillBuffer === "true" && toParam && !autoFillTriggered.current) {
      autoFillTriggered.current = true;
      window.history.replaceState({}, "", "/mobile/transfer");
      // Pass toParam directly — avoids stale closure on toLocationId state
      setTimeout(() => handleSmartFill(toParam), 300);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations, searchParams]);

  useEffect(() => {
    if (locations.length > 0 && !fromLocationId) {
      const warehouse = locations.find(l => l.type === "WAREHOUSE");
      if (warehouse) setFromLocationId(warehouse.id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations]);

  const handleSmartFill = async (locOverride?: string) => {
    const dest = locOverride || toLocationId || localStorage.getItem("bbc_pos_location_id");
    if (!dest) { showAlert("Pilih lokasi tujuan terlebih dahulu.", { type: "error" }); return; }
    setIsLoading(true);
    try {
      const res = await fetch(`/api/inventory/low-stock?locationId=${dest}`);
      if (!res.ok) throw new Error("Failed to fetch low stock");
      const data = await res.json();
      if (data.length === 0) {
        showAlert("Semua item di atas buffer limit. Tidak perlu transfer.", { type: "success" });
      } else {
        setItems(data.map((d: any) => ({ inventoryItemId: d.inventoryItemId, quantity: Math.ceil(d.recommendedTransfer) })));
        showAlert(`Auto-filled ${data.length} item di bawah buffer.`, { type: "success" });
      }
    } catch (err: any) {
      showAlert(err.message, { type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    try {
      if (fromLocationId === toLocationId) throw new Error("Source dan Destination tidak boleh sama.");
      const res = await fetch("/api/inventory/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromLocationId,
          toLocationId,
          items: items.map(i => ({ ...i, quantity: Number(i.quantity) })),
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Gagal request transfer"); }

      showAlert("Transfer request berhasil! Membuka halaman replenishment...", { type: "success" });
      setItems([{ inventoryItemId: "", quantity: 1 }]);
      fetchData();
      // Redirect to replenishment page for PO creation after transfer
      setTimeout(() => {
        window.location.href = "/inventory/replenishment";
      }, 1500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReceive = async (id: string) => {
    try {
      const res = await fetch(`/api/inventory/transfers/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Gagal menerima transfer"); }
      showAlert("Item diterima dan stok diperbarui!", { type: "success" });
      fetchData();
    } catch (err: any) {
      showAlert(`Error: ${err.message}`, { type: "error" });
    }
  };

  const updateItem = (index: number, field: string, val: string | number) => {
    const newItems = [...items];
    newItems[index][field] = val;
    setItems(newItems);
  };

  const statusLabel = (status: string) => {
    if (status === "RECEIVED") return <span className="text-xs px-2 py-1 rounded-full font-bold bg-green-100 text-green-700">Diterima</span>;
    if (status === "IN_TRANSIT") return <span className="text-xs px-2 py-1 rounded-full font-bold bg-orange-100 text-orange-700 animate-pulse">Dalam Perjalanan</span>;
    return <span className="text-xs px-2 py-1 rounded-full font-bold bg-gray-100 text-gray-700">{status}</span>;
  };

  return (
    <div className="flex flex-col h-full bg-white max-w-md mx-auto relative shadow-lg">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Stock Transfer</h1>
          <p className="text-xs opacity-80">Request &amp; Receive</p>
        </div>
      </header>

      <div className="flex bg-gray-100 p-2 shrink-0">
        <button onClick={() => setMode("request")}
          className={`flex-1 py-2 text-sm font-bold text-center rounded-lg transition-colors ${mode === "request" ? "bg-white shadow text-bbc-primary" : "text-gray-500 hover:bg-gray-200"}`}>
          New Request
        </button>
        <button onClick={() => setMode("list")}
          className={`flex-1 py-2 text-sm font-bold text-center rounded-lg transition-colors ${mode === "list" ? "bg-white shadow text-bbc-primary" : "text-gray-500 hover:bg-gray-200"}`}>
          Transfer List
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 bg-gray-50 pb-4">
        {mode === "request" ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <div className="bg-red-50 text-red-700 border border-red-200 p-3 rounded-xl text-sm font-bold">{error}</div>}

            <div className="bg-white p-4 rounded-xl border shadow-sm space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">From Location</label>
                <select required value={fromLocationId} onChange={e => setFromLocationId(e.target.value)}
                  className="w-full border rounded-xl p-3 bg-gray-50 outline-none focus:border-bbc-primary">
                  <option value="">Pilih sumber...</option>
                  {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
                </select>
              </div>
              <div className="flex justify-center text-gray-400">
                <GitCompareArrows className="w-6 h-6 rotate-90" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">To Location</label>
                <select required value={toLocationId} onChange={e => setToLocationId(e.target.value)}
                  className="w-full border rounded-xl p-3 bg-gray-50 outline-none focus:border-bbc-primary">
                  <option value="">Pilih tujuan...</option>
                  {locations.map(loc => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
                </select>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border shadow-sm">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-bold text-gray-800 text-sm">Item yang Ditransfer</h3>
                <button type="button" onClick={() => handleSmartFill()} disabled={isLoading}
                  className="text-xs bg-blue-100 text-blue-700 font-bold px-3 py-1.5 rounded-lg hover:bg-blue-200 transition-colors">
                  + Auto-Fill Buffer
                </button>
              </div>
              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div key={idx} className="flex flex-col gap-2 p-3 bg-gray-50 border rounded-xl">
                    <div className="flex gap-2">
                      <select required value={item.inventoryItemId} onChange={e => updateItem(idx, "inventoryItemId", e.target.value)}
                        className="flex-1 border rounded-lg p-2 text-sm bg-white outline-none">
                        <option value="">Pilih item...</option>
                        {inventoryItems.map(inv => <option key={inv.id} value={inv.id}>{inv.name}</option>)}
                      </select>
                      <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))}
                        disabled={items.length === 1} className="p-2 text-red-500 disabled:opacity-50">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <input type="number" min="0.1" step="0.1" required placeholder="Quantity"
                      value={item.quantity} onChange={e => updateItem(idx, "quantity", e.target.value)}
                      className="w-full border rounded-lg p-2 text-sm bg-white outline-none" />
                  </div>
                ))}
                <button type="button" onClick={() => setItems([...items, { inventoryItemId: "", quantity: 1 }])}
                  className="w-full py-2 border-2 border-dashed border-gray-300 text-gray-600 font-medium rounded-xl text-sm flex justify-center items-center hover:bg-gray-50">
                  <Plus className="w-4 h-4 mr-1" /> Tambah Item
                </button>
              </div>
            </div>

            <button type="submit" disabled={isLoading}
              className="w-full bg-black text-white p-4 rounded-xl font-bold flex justify-center shadow-lg hover:bg-gray-800 disabled:opacity-50 active:scale-95 transition-transform">
              {isLoading ? "Submitting..." : <><Save className="w-5 h-5 mr-2" /> Submit Request</>}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {transfers.length === 0 ? (
              <div className="text-center p-8 text-gray-400 text-sm">Tidak ada transfer request.</div>
            ) : (
              transfers.map((transfer: any) => (
                <div key={transfer.id} className="bg-white border rounded-xl p-4 shadow-sm">
                  <div className="flex justify-between items-start mb-3">
                    <div className="text-sm">
                      <p className="font-bold text-gray-800">{transfer.fromLocation?.name} → {transfer.toLocation?.name}</p>
                      <p className="text-xs text-gray-500 mt-1">{new Date(transfer.createdAt).toLocaleDateString("id-ID")} • {transfer.items?.length} items</p>
                    </div>
                    {statusLabel(transfer.status)}
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3 space-y-1 mb-3">
                    {transfer.items?.map((item: any) => (
                      <div key={item.id} className="text-xs flex justify-between">
                        <span className="text-gray-600">{item.inventoryItem?.name}</span>
                        <span className="font-medium">{item.quantity} {item.inventoryItem?.purchaseUnit ?? item.inventoryItem?.unit}</span>
                      </div>
                    ))}
                  </div>
                  {transfer.status === "PENDING" && (
                    <button onClick={() => handleReceive(transfer.id)}
                      className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded-lg text-sm transition-colors shadow-sm active:scale-95">
                      Tandai Diterima
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
