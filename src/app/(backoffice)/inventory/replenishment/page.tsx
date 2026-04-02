"use client";

import { useState, useEffect, useCallback } from "react";
import {
    RefreshCw, ArrowRightLeft, ShoppingCart, AlertTriangle,
    Warehouse, Store, CheckCircle2, ChevronDown, ChevronUp, Info, Truck
} from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type ReplenishmentItem = {
    inventoryItemId: string;
    name: string;
    purchaseUnit: string;
    cafeQty: number;
    cafeBuffer: number;
    shortage: number;
    warehouseQty: number;
    warehouseBuffer: number;
    availableFromWarehouse: number;
    needFromPO: number;
    supplierId: string | null;
    supplierName: string | null;
    unitPrice: number;
};

type WarehouseShortage = {
    inventoryItemId: string;
    name: string;
    purchaseUnit: string;
    warehouseQty: number;
    warehouseBuffer: number;
    shortage: number;
    supplierId: string | null;
    supplierName: string | null;
    unitPrice: number;
};

type ReplenishmentData = {
    cafeLocation: { id: string; name: string };
    warehouseLocation: { id: string; name: string };
    cafeItems: ReplenishmentItem[];
    warehouseShortages: WarehouseShortage[];
};

type Location = { id: string; name: string; type: string };

function fmt(n: number) {
    return new Intl.NumberFormat("id-ID").format(Math.round(n));
}

export default function ReplenishmentPage() {
    const { showAlert } = useAlert();

    const [locations, setLocations] = useState<Location[]>([]);
    const [cafeId, setCafeId] = useState("");
    const [warehouseId, setWarehouseId] = useState("");
    const [data, setData] = useState<ReplenishmentData | null>(null);
    const [loading, setLoading] = useState(false);
    const [creatingTransfer, setCreatingTransfer] = useState(false);
    const [creatingPO, setCreatingPO] = useState(false);
    const [creatingWarehousePO, setCreatingWarehousePO] = useState(false);

    // Editable quantities for each section
    const [transferQtys, setTransferQtys] = useState<Record<string, number>>({});
    const [poQtys, setPoQtys] = useState<Record<string, number>>({});
    const [warehousePoQtys, setWarehousePoQtys] = useState<Record<string, number>>({});

    // Collapsible sections
    const [showTransfer, setShowTransfer] = useState(true);
    const [showPO, setShowPO] = useState(true);
    const [showWarehousePO, setShowWarehousePO] = useState(true);

    useEffect(() => {
        fetch("/api/locations")
            .then(r => r.json())
            .then((locs: Location[]) => {
                setLocations(locs);
                const cafe = locs.find(l => l.type === "CAFE");
                const warehouse = locs.find(l => l.type === "WAREHOUSE");
                if (cafe) setCafeId(cafe.id);
                if (warehouse) setWarehouseId(warehouse.id);
            })
            .catch(() => {});
    }, []);

    const fetchData = useCallback(async () => {
        if (!cafeId || !warehouseId) return;
        setLoading(true);
        try {
            const res = await fetch(`/api/inventory/replenishment?cafeId=${cafeId}&warehouseId=${warehouseId}`);
            if (!res.ok) throw new Error("Failed to fetch");
            const d: ReplenishmentData = await res.json();
            setData(d);

            // Pre-fill transfer qtys = availableFromWarehouse
            const tq: Record<string, number> = {};
            d.cafeItems.forEach(item => {
                if (item.availableFromWarehouse > 0) tq[item.inventoryItemId] = item.availableFromWarehouse;
            });
            setTransferQtys(tq);

            // Pre-fill PO qtys = shortage + cafeBuffer (restock to 2× buffer)
            const pq: Record<string, number> = {};
            d.cafeItems.forEach(item => {
                if (item.needFromPO > 0) pq[item.inventoryItemId] = item.needFromPO + item.cafeBuffer;
            });
            setPoQtys(pq);

            // Pre-fill warehouse PO qtys = shortage + warehouseBuffer (restock to 2× buffer)
            const wq: Record<string, number> = {};
            d.warehouseShortages.forEach(item => {
                wq[item.inventoryItemId] = item.shortage + item.warehouseBuffer;
            });
            setWarehousePoQtys(wq);
        } catch {
            showAlert("Gagal memuat data replenishment", { type: "error" });
        } finally {
            setLoading(false);
        }
    }, [cafeId, warehouseId, showAlert]);

    useEffect(() => {
        if (cafeId && warehouseId) fetchData();
    }, [cafeId, warehouseId, fetchData]);

    const transferItems = data?.cafeItems.filter(i => i.availableFromWarehouse > 0) ?? [];
    const poItems = data?.cafeItems.filter(i => i.needFromPO > 0) ?? [];

    // Group PO items by supplier
    const poBySupplier = poItems.reduce<Record<string, { supplierId: string; supplierName: string | null; items: ReplenishmentItem[] }>>(
        (acc, item) => {
            const key = item.supplierId ?? "__none__";
            if (!acc[key]) acc[key] = { supplierId: item.supplierId ?? "", supplierName: item.supplierName, items: [] };
            acc[key].items.push(item);
            return acc;
        },
        {}
    );

    const warehousePoBySupplier = (data?.warehouseShortages ?? []).reduce<Record<string, { supplierId: string; supplierName: string | null; items: WarehouseShortage[] }>>(
        (acc, item) => {
            const key = item.supplierId ?? "__none__";
            if (!acc[key]) acc[key] = { supplierId: item.supplierId ?? "", supplierName: item.supplierName, items: [] };
            acc[key].items.push(item);
            return acc;
        },
        {}
    );

    async function handleCreateTransfer() {
        if (!data || transferItems.length === 0) return;
        const items = transferItems
            .map(i => ({ inventoryItemId: i.inventoryItemId, quantity: transferQtys[i.inventoryItemId] ?? i.availableFromWarehouse }))
            .filter(i => i.quantity > 0);
        if (items.length === 0) return;

        setCreatingTransfer(true);
        try {
            const res = await fetch("/api/inventory/transfers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ fromLocationId: warehouseId, toLocationId: cafeId, items }),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Transfer failed");
            }
            showAlert(`Transfer berhasil dibuat untuk ${items.length} item`, { type: "success" });
            await fetchData(); // Re-fetch to update all sections including warehouse shortage
        } catch (e: any) {
            showAlert(e.message || "Gagal membuat transfer", { type: "error" });
        } finally {
            setCreatingTransfer(false);
        }
    }

    async function handleCreatePO(warehouseMode = false) {
        const bySupplier = warehouseMode ? warehousePoBySupplier : poBySupplier;
        const qtys = warehouseMode ? warehousePoQtys : poQtys;
        const locationId = warehouseMode ? warehouseId : warehouseId; // POs always go to warehouse
        const suppliersWithItems = Object.values(bySupplier).filter(g => g.supplierId && g.items.length > 0);

        if (suppliersWithItems.length === 0) {
            showAlert("Tidak ada item dengan supplier yang valid untuk PO", { type: "error" });
            return;
        }

        if (warehouseMode) setCreatingWarehousePO(true);
        else setCreatingPO(true);

        let created = 0;
        let failed = 0;
        for (const group of suppliersWithItems) {
            const items = group.items.map(i => ({
                inventoryItemId: i.inventoryItemId,
                quantity: qtys[i.inventoryItemId] ?? 1,
                unitPrice: i.unitPrice,
            })).filter(i => i.quantity > 0);

            if (items.length === 0) continue;
            try {
                const res = await fetch("/api/purchase-orders", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ locationId, supplierId: group.supplierId, items }),
                });
                if (res.ok) created++;
                else failed++;
            } catch {
                failed++;
            }
        }

        if (warehouseMode) setCreatingWarehousePO(false);
        else setCreatingPO(false);

        if (created > 0) {
            showAlert(`${created} PO berhasil dibuat${failed > 0 ? `, ${failed} gagal` : ""}. Cek di halaman Purchase Orders.`, { type: "success" });
        } else {
            showAlert("Semua PO gagal dibuat. Coba lagi.", { type: "error" });
        }
    }

    const cafes = locations.filter(l => l.type === "CAFE");
    const warehouses = locations.filter(l => l.type === "WAREHOUSE");
    const totalUnderBuffer = (data?.cafeItems.length ?? 0);
    const warehouseAlerts = data?.warehouseShortages.length ?? 0;

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <RefreshCw className="w-6 h-6 text-bbc-primary" />
                        Replenishment
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Kelola transfer gudang → cafe dan rekomendasi pembelian stok
                    </p>
                </div>
                <button
                    onClick={fetchData}
                    disabled={loading}
                    className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-semibold text-sm shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            {/* Location selectors */}
            <div className="bg-white rounded-xl shadow-md border border-gray-300 p-4">
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1">
                        <label className="block text-xs font-semibold text-gray-500 mb-1 flex items-center gap-1">
                            <Store className="w-3 h-3" /> Cafe (Tujuan Transfer)
                        </label>
                        <select
                            value={cafeId}
                            onChange={e => setCafeId(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        >
                            {cafes.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                        </select>
                    </div>
                    <div className="flex-1">
                        <label className="block text-xs font-semibold text-gray-500 mb-1 flex items-center gap-1">
                            <Warehouse className="w-3 h-3" /> Gudang (Sumber Transfer + PO)
                        </label>
                        <select
                            value={warehouseId}
                            onChange={e => setWarehouseId(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        >
                            {warehouses.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                        </select>
                    </div>
                    {data && (
                        <div className="flex items-end gap-3">
                            <div className="text-center">
                                <div className="text-2xl font-bold text-red-600">{totalUnderBuffer}</div>
                                <div className="text-xs text-gray-500">item di bawah buffer</div>
                            </div>
                            {warehouseAlerts > 0 && (
                                <div className="text-center">
                                    <div className="text-2xl font-bold text-orange-500">{warehouseAlerts}</div>
                                    <div className="text-xs text-gray-500">gudang perlu PO</div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {loading && (
                <div className="text-center py-12 text-gray-400">
                    <RefreshCw className="w-8 h-8 mx-auto mb-2 animate-spin" />
                    Memuat data stok...
                </div>
            )}

            {!loading && data && totalUnderBuffer === 0 && warehouseAlerts === 0 && (
                <div className="bg-white rounded-xl shadow-md border border-gray-300 p-12 text-center">
                    <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-500" />
                    <h3 className="text-lg font-semibold text-gray-700">Semua stok di atas buffer!</h3>
                    <p className="text-sm text-gray-400 mt-1">Tidak ada item yang perlu ditransfer atau dipesan.</p>
                </div>
            )}

            {/* Section 1: Transfer dari Gudang */}
            {!loading && data && transferItems.length > 0 && (
                <div className="bg-white rounded-xl shadow-md border border-gray-300 overflow-hidden">
                    <button
                        onClick={() => setShowTransfer(v => !v)}
                        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                    >
                        <div className="flex items-center gap-2">
                            <ArrowRightLeft className="w-5 h-5 text-blue-600" />
                            <h2 className="text-base font-bold text-gray-900">
                                Transfer dari Gudang
                                <span className="ml-2 text-sm font-normal text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                                    {transferItems.length} item
                                </span>
                            </h2>
                        </div>
                        {showTransfer ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </button>

                    {showTransfer && (
                        <>
                            <div className="overflow-x-auto border-t border-gray-100">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                                        <tr>
                                            <th className="px-4 py-3 text-left">Item</th>
                                            <th className="px-4 py-3 text-right">Stok Cafe</th>
                                            <th className="px-4 py-3 text-right">Buffer</th>
                                            <th className="px-4 py-3 text-right">Kekurangan</th>
                                            <th className="px-4 py-3 text-right">Stok Gudang</th>
                                            <th className="px-4 py-3 text-center">Qty Transfer</th>
                                            <th className="px-4 py-3 text-left">Satuan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {transferItems.map(item => (
                                            <tr key={item.inventoryItemId} className="hover:bg-blue-50/30 transition-colors">
                                                <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                                                <td className="px-4 py-3 text-right text-red-600 font-semibold">
                                                    {item.cafeQty % 1 === 0 ? item.cafeQty : item.cafeQty.toFixed(2)}
                                                </td>
                                                <td className="px-4 py-3 text-right text-gray-500">
                                                    {item.cafeBuffer % 1 === 0 ? item.cafeBuffer : item.cafeBuffer.toFixed(2)}
                                                </td>
                                                <td className="px-4 py-3 text-right text-orange-600 font-medium">
                                                    {item.shortage % 1 === 0 ? item.shortage : item.shortage.toFixed(2)}
                                                </td>
                                                <td className="px-4 py-3 text-right text-gray-700">
                                                    {item.warehouseQty % 1 === 0 ? item.warehouseQty : item.warehouseQty.toFixed(2)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.5"
                                                        value={transferQtys[item.inventoryItemId] ?? item.availableFromWarehouse}
                                                        onChange={e => setTransferQtys(prev => ({ ...prev, [item.inventoryItemId]: parseFloat(e.target.value) || 0 }))}
                                                        className="w-24 border border-gray-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                                                    />
                                                </td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{item.purchaseUnit}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <div className="p-4 border-t border-gray-100 flex justify-end">
                                <button
                                    onClick={handleCreateTransfer}
                                    disabled={creatingTransfer}
                                    className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50"
                                >
                                    <ArrowRightLeft className="w-4 h-4" />
                                    {creatingTransfer ? "Membuat Transfer..." : "Buat Transfer Sekarang"}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Section 2: Saran Pembelian (PO) */}
            {!loading && data && poItems.length > 0 && (
                <div className="bg-white rounded-xl shadow-md border border-gray-300 overflow-hidden">
                    <button
                        onClick={() => setShowPO(v => !v)}
                        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                    >
                        <div className="flex items-center gap-2">
                            <ShoppingCart className="w-5 h-5 text-green-600" />
                            <h2 className="text-base font-bold text-gray-900">
                                Saran Pembelian (PO)
                                <span className="ml-2 text-sm font-normal text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                                    {poItems.length} item
                                </span>
                            </h2>
                        </div>
                        {showPO ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </button>

                    {showPO && (
                        <>
                            <div className="px-4 py-2 border-t border-gray-100 bg-blue-50/50 flex items-start gap-2 text-xs text-blue-700">
                                <Info className="w-4 h-4 mt-0.5 shrink-0" />
                                <span>
                                    Qty sudah disesuaikan agar stok kembali ke <strong>2× buffer</strong> (kekurangan + 1 buffer extra).
                                    Ubah sesuai kebutuhan sebelum membuat PO.
                                </span>
                            </div>

                            {Object.entries(poBySupplier).map(([key, group]) => (
                                <div key={key}>
                                    <div className="px-4 py-2 bg-gray-50 border-t border-gray-200 flex items-center gap-2">
                                        <Truck className="w-4 h-4 text-gray-400" />
                                        <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                                            {group.supplierName ?? "— Supplier belum diset —"}
                                        </span>
                                        {!group.supplierId && (
                                            <span className="text-xs text-red-500 bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                <AlertTriangle className="w-3 h-3" /> Tidak bisa dibuat PO
                                            </span>
                                        )}
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm">
                                            <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                                                <tr>
                                                    <th className="px-4 py-2 text-left">Item</th>
                                                    <th className="px-4 py-2 text-right">Stok Cafe</th>
                                                    <th className="px-4 py-2 text-right">Buffer</th>
                                                    <th className="px-4 py-2 text-right">Kekurangan</th>
                                                    <th className="px-4 py-2 text-center">Saran Qty</th>
                                                    <th className="px-4 py-2 text-right">Est. Harga</th>
                                                    <th className="px-4 py-2 text-left">Satuan</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {group.items.map(item => {
                                                    const qty = poQtys[item.inventoryItemId] ?? (item.needFromPO + item.cafeBuffer);
                                                    const estHarga = qty * item.unitPrice;
                                                    return (
                                                        <tr
                                                            key={item.inventoryItemId}
                                                            className={`transition-colors ${!group.supplierId ? "opacity-50 bg-gray-50" : "hover:bg-green-50/20"}`}
                                                        >
                                                            <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                                                            <td className="px-4 py-3 text-right text-red-600 font-semibold">
                                                                {item.cafeQty % 1 === 0 ? item.cafeQty : item.cafeQty.toFixed(2)}
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-gray-500">
                                                                {item.cafeBuffer % 1 === 0 ? item.cafeBuffer : item.cafeBuffer.toFixed(2)}
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-orange-600 font-medium">
                                                                {item.needFromPO % 1 === 0 ? item.needFromPO : item.needFromPO.toFixed(2)}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    step="0.5"
                                                                    disabled={!group.supplierId}
                                                                    value={qty}
                                                                    onChange={e => setPoQtys(prev => ({ ...prev, [item.inventoryItemId]: parseFloat(e.target.value) || 0 }))}
                                                                    className="w-24 border border-gray-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-green-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                                                />
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-gray-600 text-xs">
                                                                Rp {fmt(estHarga)}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-500 text-xs">{item.purchaseUnit}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}

                            <div className="p-4 border-t border-gray-100 flex items-center justify-between">
                                <span className="text-xs text-gray-400">
                                    {Object.values(poBySupplier).filter(g => g.supplierId).length} supplier akan dibuatkan PO terpisah
                                </span>
                                <button
                                    onClick={() => handleCreatePO(false)}
                                    disabled={creatingPO}
                                    className="flex items-center gap-2 px-5 py-2 bg-green-600 text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50"
                                >
                                    <ShoppingCart className="w-4 h-4" />
                                    {creatingPO ? "Membuat PO..." : "Buat PO"}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Section 3: Gudang Perlu Reorder */}
            {!loading && data && data.warehouseShortages.length > 0 && (
                <div className="bg-white rounded-xl shadow-md border border-orange-300 overflow-hidden">
                    <button
                        onClick={() => setShowWarehousePO(v => !v)}
                        className="w-full flex items-center justify-between p-4 hover:bg-orange-50/30 transition-colors"
                    >
                        <div className="flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5 text-orange-500" />
                            <h2 className="text-base font-bold text-gray-900">
                                Gudang Perlu Reorder
                                <span className="ml-2 text-sm font-normal text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                                    {data.warehouseShortages.length} item
                                </span>
                            </h2>
                            <span className="text-xs text-orange-600 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-full">
                                {data.warehouseLocation.name}
                            </span>
                        </div>
                        {showWarehousePO ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </button>

                    {showWarehousePO && (
                        <>
                            <div className="px-4 py-2 border-t border-orange-100 bg-orange-50/50 flex items-start gap-2 text-xs text-orange-700">
                                <Info className="w-4 h-4 mt-0.5 shrink-0" />
                                <span>
                                    Stok gudang di bawah buffer. Qty disesuaikan ke <strong>2× buffer gudang</strong>. Ubah sesuai kebutuhan.
                                </span>
                            </div>

                            {Object.entries(warehousePoBySupplier).map(([key, group]) => (
                                <div key={key}>
                                    <div className="px-4 py-2 bg-gray-50 border-t border-gray-200 flex items-center gap-2">
                                        <Truck className="w-4 h-4 text-gray-400" />
                                        <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                                            {group.supplierName ?? "— Supplier belum diset —"}
                                        </span>
                                        {!group.supplierId && (
                                            <span className="text-xs text-red-500 bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                <AlertTriangle className="w-3 h-3" /> Tidak bisa dibuat PO
                                            </span>
                                        )}
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm">
                                            <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                                                <tr>
                                                    <th className="px-4 py-2 text-left">Item</th>
                                                    <th className="px-4 py-2 text-right">Stok Gudang</th>
                                                    <th className="px-4 py-2 text-right">Buffer</th>
                                                    <th className="px-4 py-2 text-right">Kekurangan</th>
                                                    <th className="px-4 py-2 text-center">Saran Qty</th>
                                                    <th className="px-4 py-2 text-right">Est. Harga</th>
                                                    <th className="px-4 py-2 text-left">Satuan</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {group.items.map(item => {
                                                    const qty = warehousePoQtys[item.inventoryItemId] ?? (item.shortage + item.warehouseBuffer);
                                                    const estHarga = qty * item.unitPrice;
                                                    return (
                                                        <tr
                                                            key={item.inventoryItemId}
                                                            className={`transition-colors ${!group.supplierId ? "opacity-50 bg-gray-50" : "hover:bg-orange-50/20"}`}
                                                        >
                                                            <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                                                            <td className="px-4 py-3 text-right text-red-600 font-semibold">
                                                                {item.warehouseQty % 1 === 0 ? item.warehouseQty : item.warehouseQty.toFixed(2)}
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-gray-500">
                                                                {item.warehouseBuffer % 1 === 0 ? item.warehouseBuffer : item.warehouseBuffer.toFixed(2)}
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-orange-600 font-medium">
                                                                {item.shortage % 1 === 0 ? item.shortage : item.shortage.toFixed(2)}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    step="0.5"
                                                                    disabled={!group.supplierId}
                                                                    value={qty}
                                                                    onChange={e => setWarehousePoQtys(prev => ({ ...prev, [item.inventoryItemId]: parseFloat(e.target.value) || 0 }))}
                                                                    className="w-24 border border-gray-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                                                />
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-gray-600 text-xs">
                                                                Rp {fmt(estHarga)}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-500 text-xs">{item.purchaseUnit}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}

                            <div className="p-4 border-t border-orange-100 flex items-center justify-between">
                                <span className="text-xs text-gray-400">
                                    {Object.values(warehousePoBySupplier).filter(g => g.supplierId).length} supplier akan dibuatkan PO terpisah
                                </span>
                                <button
                                    onClick={() => handleCreatePO(true)}
                                    disabled={creatingWarehousePO}
                                    className="flex items-center gap-2 px-5 py-2 bg-orange-500 text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50"
                                >
                                    <ShoppingCart className="w-4 h-4" />
                                    {creatingWarehousePO ? "Membuat PO..." : "Buat PO Gudang"}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* No under-buffer cafe items but warehouse has issues */}
            {!loading && data && totalUnderBuffer === 0 && warehouseAlerts === 0 && (
                <></>
            )}
        </div>
    );
}

