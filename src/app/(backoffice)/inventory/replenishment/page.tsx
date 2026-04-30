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
    alreadyInPO: number;
    inTransitQty: number;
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
    alreadyInPO: number;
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

function qtyDisplay(n: number) {
    return n % 1 === 0 ? String(n) : n.toFixed(2);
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

    // Editable quantities
    const [transferQtys, setTransferQtys] = useState<Record<string, number>>({});
    const [poQtys, setPoQtys] = useState<Record<string, number>>({});
    const [warehousePoQtys, setWarehousePoQtys] = useState<Record<string, number>>({});

    // Checkboxes for PO sections (checked = will be included in PO)
    const [poChecked, setPoChecked] = useState<Set<string>>(new Set());
    const [warehousePoChecked, setWarehousePoChecked] = useState<Set<string>>(new Set());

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

            // Pre-fill transfer qtys — ceil to nearest whole unit (can't transfer fractions of BAG/BOTTLE)
            const tq: Record<string, number> = {};
            d.cafeItems.forEach(item => {
                if (item.availableFromWarehouse > 0) tq[item.inventoryItemId] = Math.ceil(item.availableFromWarehouse);
            });
            setTransferQtys(tq);

            // Pre-fill PO qtys = shortage + buffer (2× buffer target), check all items (with or without supplier)
            const pq: Record<string, number> = {};
            const pc = new Set<string>();
            d.cafeItems.forEach(item => {
                if (item.needFromPO > 0) {
                    pq[item.inventoryItemId] = item.needFromPO + item.cafeBuffer;
                    pc.add(item.inventoryItemId);
                }
            });
            setPoQtys(pq);
            setPoChecked(pc);

            // Pre-fill warehouse PO qtys, check all items
            const wq: Record<string, number> = {};
            const wc = new Set<string>();
            d.warehouseShortages.forEach(item => {
                wq[item.inventoryItemId] = item.shortage + item.warehouseBuffer;
                wc.add(item.inventoryItemId);
            });
            setWarehousePoQtys(wq);
            setWarehousePoChecked(wc);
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

    const poBySupplier = poItems.reduce<Record<string, { supplierId: string; supplierName: string | null; items: ReplenishmentItem[] }>>(
        (acc, item) => {
            const key = item.supplierId ?? "__none__";
            if (!acc[key]) acc[key] = { supplierId: item.supplierId ?? "", supplierName: item.supplierName, items: [] };
            acc[key].items.push(item);
            return acc;
        }, {}
    );

    const warehousePoBySupplier = (data?.warehouseShortages ?? []).reduce<Record<string, { supplierId: string; supplierName: string | null; items: WarehouseShortage[] }>>(
        (acc, item) => {
            const key = item.supplierId ?? "__none__";
            if (!acc[key]) acc[key] = { supplierId: item.supplierId ?? "", supplierName: item.supplierName, items: [] };
            acc[key].items.push(item);
            return acc;
        }, {}
    );

    // Toggle helpers
    function togglePoItem(id: string, has: boolean) {
        setPoChecked(prev => { const s = new Set(prev); has ? s.delete(id) : s.add(id); return s; });
    }
    function toggleWarehousePoItem(id: string, has: boolean) {
        setWarehousePoChecked(prev => { const s = new Set(prev); has ? s.delete(id) : s.add(id); return s; });
    }
    function toggleSupplierGroup(ids: string[], allChecked: boolean, warehouse: boolean) {
        if (warehouse) {
            setWarehousePoChecked(prev => {
                const s = new Set(prev);
                ids.forEach(id => allChecked ? s.delete(id) : s.add(id));
                return s;
            });
        } else {
            setPoChecked(prev => {
                const s = new Set(prev);
                ids.forEach(id => allChecked ? s.delete(id) : s.add(id));
                return s;
            });
        }
    }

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
            if (!res.ok) { const err = await res.json(); throw new Error(err.error || "Transfer failed"); }
            showAlert(`Transfer berhasil dibuat untuk ${items.length} item`, { type: "success" });
            await fetchData();
        } catch (e: any) {
            showAlert(e.message || "Gagal membuat transfer", { type: "error" });
        } finally {
            setCreatingTransfer(false);
        }
    }

    async function handleCreatePO(warehouseMode = false) {
        const bySupplier = warehouseMode ? warehousePoBySupplier : poBySupplier;
        const qtys = warehouseMode ? warehousePoQtys : poQtys;
        const checked = warehouseMode ? warehousePoChecked : poChecked;

        // Filter groups to only include checked items (no-supplier groups allowed — supplierId will be null)
        const groupsToCreate = Object.values(bySupplier)
            .map(g => ({
                ...g,
                items: g.items.filter(i => checked.has(i.inventoryItemId)),
            }))
            .filter(g => g.items.length > 0);

        if (groupsToCreate.length === 0) {
            showAlert("Pilih minimal satu item untuk dibuat PO", { type: "error" });
            return;
        }

        if (warehouseMode) setCreatingWarehousePO(true);
        else setCreatingPO(true);

        let created = 0;
        let failed = 0;
        for (const group of groupsToCreate) {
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
                    body: JSON.stringify({ locationId: warehouseId, supplierId: group.supplierId, items, source: "replenishment" }),
                });
                if (res.ok) created++; else failed++;
            } catch { failed++; }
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
    const totalUnderBuffer = data?.cafeItems.length ?? 0;
    const warehouseAlerts = data?.warehouseShortages.length ?? 0;

    // Totals for footer
    const poSelectedCount = poItems.filter(i => poChecked.has(i.inventoryItemId)).length;
    const poSelectedTotal = poItems
        .filter(i => poChecked.has(i.inventoryItemId))
        .reduce((sum, i) => sum + (poQtys[i.inventoryItemId] ?? (i.needFromPO + i.cafeBuffer)) * i.unitPrice, 0);

    const whPoSelectedCount = (data?.warehouseShortages ?? []).filter(i => warehousePoChecked.has(i.inventoryItemId)).length;
    const whPoSelectedTotal = (data?.warehouseShortages ?? [])
        .filter(i => warehousePoChecked.has(i.inventoryItemId))
        .reduce((sum, i) => sum + (warehousePoQtys[i.inventoryItemId] ?? (i.shortage + i.warehouseBuffer)) * i.unitPrice, 0);

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <RefreshCw className="w-6 h-6 text-bbc-primary" />
                        Replenishment
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">Kelola transfer gudang → cafe dan rekomendasi pembelian stok</p>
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
                        <select value={cafeId} onChange={e => setCafeId(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm">
                            {cafes.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                        </select>
                    </div>
                    <div className="flex-1">
                        <label className="block text-xs font-semibold text-gray-500 mb-1 flex items-center gap-1">
                            <Warehouse className="w-3 h-3" /> Gudang (Sumber Transfer + PO)
                        </label>
                        <select value={warehouseId} onChange={e => setWarehouseId(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm">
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
                    <button onClick={() => setShowTransfer(v => !v)}
                        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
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
                                                <td className="px-4 py-3 text-right text-red-600 font-semibold">{qtyDisplay(item.cafeQty)}</td>
                                                <td className="px-4 py-3 text-right text-gray-500">{qtyDisplay(item.cafeBuffer)}</td>
                                                <td className="px-4 py-3 text-right text-orange-600 font-medium">{qtyDisplay(item.shortage)}</td>
                                                <td className="px-4 py-3 text-right text-gray-700">{qtyDisplay(item.warehouseQty)}</td>
                                                <td className="px-4 py-3">
                                                    <input type="number" min="0" step="1"
                                                        value={transferQtys[item.inventoryItemId] ?? Math.ceil(item.availableFromWarehouse)}
                                                        onChange={e => setTransferQtys(prev => ({ ...prev, [item.inventoryItemId]: Math.max(0, parseInt(e.target.value) || 0) }))}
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
                                <button onClick={handleCreateTransfer} disabled={creatingTransfer}
                                    className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50">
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
                    <button onClick={() => setShowPO(v => !v)}
                        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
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
                                    Centang item yang ingin dibuat PO, lalu sesuaikan qty sebelum submit.
                                </span>
                            </div>

                            {Object.entries(poBySupplier).map(([key, group]) => {
                                const allIds = group.items.map(i => i.inventoryItemId);
                                const checkedInGroup = allIds.filter(id => poChecked.has(id));
                                const allGroupChecked = allIds.length > 0 && checkedInGroup.length === allIds.length;
                                const someGroupChecked = checkedInGroup.length > 0 && !allGroupChecked;

                                return (
                                    <div key={key}>
                                        {/* Supplier group header */}
                                        <div className="px-4 py-2 bg-gray-50 border-t border-gray-200 flex items-center gap-3">
                                            <input
                                                type="checkbox"
                                                checked={allGroupChecked}
                                                ref={el => { if (el) el.indeterminate = someGroupChecked; }}
                                                onChange={() => toggleSupplierGroup(allIds, allGroupChecked, false)}
                                                className="w-4 h-4 accent-green-600 cursor-pointer"
                                                title="Pilih semua dari supplier ini"
                                            />
                                            <Truck className="w-4 h-4 text-gray-400" />
                                            <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex-1">
                                                {group.supplierName ?? "NO SUPPLIER / SHOPEE"}
                                            </span>
                                            {!group.supplierId && (
                                                <span className="text-xs text-orange-500 bg-orange-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                    <AlertTriangle className="w-3 h-3" /> Tanpa supplier
                                                </span>
                                            )}
                                        </div>

                                        <div className="overflow-x-auto">
                                            <table className="w-full text-sm">
                                                <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                                                    <tr>
                                                        <th className="px-4 py-2 w-8"></th>
                                                        <th className="px-4 py-2 text-left">Item</th>
                                                        <th className="px-4 py-2 text-right">Stok Cafe</th>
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
                                                        const isChecked = poChecked.has(item.inventoryItemId);
                                                        const qty = poQtys[item.inventoryItemId] ?? (item.needFromPO + item.cafeBuffer);
                                                        const estHarga = qty * item.unitPrice;
                                                        const disabled = false;

                                                        return (
                                                            <tr key={item.inventoryItemId}
                                                                onClick={() => togglePoItem(item.inventoryItemId, isChecked)}
                                                                className={`transition-colors cursor-pointer ${
                                                                    disabled
                                                                        ? "opacity-40 bg-gray-50 cursor-not-allowed"
                                                                        : isChecked
                                                                            ? "bg-green-50/40 hover:bg-green-50/60"
                                                                            : "hover:bg-gray-50 opacity-60"
                                                                }`}
                                                            >
                                                                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isChecked}
                                                                        disabled={disabled}
                                                                        onChange={() => !disabled && togglePoItem(item.inventoryItemId, isChecked)}
                                                                        className="w-4 h-4 accent-green-600 cursor-pointer disabled:cursor-not-allowed"
                                                                    />
                                                                </td>
                                                                <td className="px-4 py-3">
                                                                    <span className="font-medium text-gray-900">{item.name}</span>
                                                                    {(item.alreadyInPO > 0 || item.inTransitQty > 0) && (
                                                                        <div className="flex gap-1 mt-1">
                                                                            {item.alreadyInPO > 0 && <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-bold">PO: {qtyDisplay(item.alreadyInPO)} pending</span>}
                                                                            {item.inTransitQty > 0 && <span className="text-[10px] bg-orange-50 text-orange-600 px-1.5 py-0.5 rounded font-bold">Transfer: {qtyDisplay(item.inTransitQty)} in transit</span>}
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-3 text-right text-red-600 font-semibold">{qtyDisplay(item.cafeQty)}</td>
                                                                <td className="px-4 py-3 text-right text-gray-700">{qtyDisplay(item.warehouseQty)}</td>
                                                                <td className="px-4 py-3 text-right text-gray-500">{qtyDisplay(item.cafeBuffer)}</td>
                                                                <td className="px-4 py-3 text-right text-orange-600 font-medium">{qtyDisplay(item.needFromPO)}</td>
                                                                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                                                    <input
                                                                        type="number" min="0" step="0.5"
                                                                        disabled={disabled}
                                                                        value={qty}
                                                                        onChange={e => setPoQtys(prev => ({ ...prev, [item.inventoryItemId]: parseFloat(e.target.value) || 0 }))}
                                                                        className="w-24 border border-gray-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-green-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                                                    />
                                                                </td>
                                                                <td className="px-4 py-3 text-right text-gray-600 text-xs">
                                                                    {isChecked ? `Rp ${fmt(estHarga)}` : "—"}
                                                                </td>
                                                                <td className="px-4 py-3 text-gray-500 text-xs">{item.purchaseUnit}</td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                );
                            })}

                            <div className="p-4 border-t border-gray-100 flex items-center justify-between gap-4">
                                <div className="text-sm text-gray-600">
                                    <span className="font-semibold text-green-700">{poSelectedCount}</span>
                                    <span className="text-gray-400"> / {poItems.length} item dipilih</span>
                                    {poSelectedCount > 0 && (
                                        <span className="ml-3 text-gray-500">
                                            Est. total: <span className="font-semibold text-gray-700">Rp {fmt(poSelectedTotal)}</span>
                                        </span>
                                    )}
                                </div>
                                <button
                                    onClick={() => handleCreatePO(false)}
                                    disabled={creatingPO || poSelectedCount === 0}
                                    className="flex items-center gap-2 px-5 py-2 bg-green-600 text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50"
                                >
                                    <ShoppingCart className="w-4 h-4" />
                                    {creatingPO ? "Membuat PO..." : `Buat PO (${poSelectedCount} item)`}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Section 3: Gudang Perlu Reorder */}
            {!loading && data && data.warehouseShortages.length > 0 && (
                <div className="bg-white rounded-xl shadow-md border border-orange-300 overflow-hidden">
                    <button onClick={() => setShowWarehousePO(v => !v)}
                        className="w-full flex items-center justify-between p-4 hover:bg-orange-50/30 transition-colors">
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
                                    Stok gudang di bawah buffer. Qty disesuaikan ke <strong>2× buffer gudang</strong>.
                                    Centang item yang ingin dibuat PO, sesuaikan qty, lalu submit.
                                </span>
                            </div>

                            {Object.entries(warehousePoBySupplier).map(([key, group]) => {
                                const allIds = group.items.map(i => i.inventoryItemId);
                                const checkedInGroup = allIds.filter(id => warehousePoChecked.has(id));
                                const allGroupChecked = allIds.length > 0 && checkedInGroup.length === allIds.length;
                                const someGroupChecked = checkedInGroup.length > 0 && !allGroupChecked;

                                return (
                                    <div key={key}>
                                        <div className="px-4 py-2 bg-gray-50 border-t border-gray-200 flex items-center gap-3">
                                            <input
                                                type="checkbox"
                                                checked={allGroupChecked}
                                                ref={el => { if (el) el.indeterminate = someGroupChecked; }}
                                                onChange={() => toggleSupplierGroup(allIds, allGroupChecked, true)}
                                                className="w-4 h-4 accent-orange-500 cursor-pointer"
                                                title="Pilih semua dari supplier ini"
                                            />
                                            <Truck className="w-4 h-4 text-gray-400" />
                                            <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex-1">
                                                {group.supplierName ?? "NO SUPPLIER / SHOPEE"}
                                            </span>
                                            {!group.supplierId && (
                                                <span className="text-xs text-orange-500 bg-orange-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                    <AlertTriangle className="w-3 h-3" /> Tanpa supplier
                                                </span>
                                            )}
                                        </div>

                                        <div className="overflow-x-auto">
                                            <table className="w-full text-sm">
                                                <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                                                    <tr>
                                                        <th className="px-4 py-2 w-8"></th>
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
                                                        const isChecked = warehousePoChecked.has(item.inventoryItemId);
                                                        const qty = warehousePoQtys[item.inventoryItemId] ?? (item.shortage + item.warehouseBuffer);
                                                        const estHarga = qty * item.unitPrice;
                                                        const disabled = false;

                                                        return (
                                                            <tr key={item.inventoryItemId}
                                                                onClick={() => toggleWarehousePoItem(item.inventoryItemId, isChecked)}
                                                                className={`transition-colors cursor-pointer ${
                                                                    disabled
                                                                        ? "opacity-40 bg-gray-50 cursor-not-allowed"
                                                                        : isChecked
                                                                            ? "bg-orange-50/40 hover:bg-orange-50/60"
                                                                            : "hover:bg-gray-50 opacity-60"
                                                                }`}
                                                            >
                                                                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isChecked}
                                                                        disabled={disabled}
                                                                        onChange={() => !disabled && toggleWarehousePoItem(item.inventoryItemId, isChecked)}
                                                                        className="w-4 h-4 accent-orange-500 cursor-pointer disabled:cursor-not-allowed"
                                                                    />
                                                                </td>
                                                                <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                                                                <td className="px-4 py-3 text-right text-red-600 font-semibold">{qtyDisplay(item.warehouseQty)}</td>
                                                                <td className="px-4 py-3 text-right text-gray-500">{qtyDisplay(item.warehouseBuffer)}</td>
                                                                <td className="px-4 py-3 text-right text-orange-600 font-medium">{qtyDisplay(item.shortage)}</td>
                                                                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                                                    <input
                                                                        type="number" min="0" step="0.5"
                                                                        disabled={disabled}
                                                                        value={qty}
                                                                        onChange={e => setWarehousePoQtys(prev => ({ ...prev, [item.inventoryItemId]: parseFloat(e.target.value) || 0 }))}
                                                                        className="w-24 border border-gray-300 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                                                    />
                                                                </td>
                                                                <td className="px-4 py-3 text-right text-gray-600 text-xs">
                                                                    {isChecked ? `Rp ${fmt(estHarga)}` : "—"}
                                                                </td>
                                                                <td className="px-4 py-3 text-gray-500 text-xs">{item.purchaseUnit}</td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                );
                            })}

                            <div className="p-4 border-t border-orange-100 flex items-center justify-between gap-4">
                                <div className="text-sm text-gray-600">
                                    <span className="font-semibold text-orange-600">{whPoSelectedCount}</span>
                                    <span className="text-gray-400"> / {data.warehouseShortages.length} item dipilih</span>
                                    {whPoSelectedCount > 0 && (
                                        <span className="ml-3 text-gray-500">
                                            Est. total: <span className="font-semibold text-gray-700">Rp {fmt(whPoSelectedTotal)}</span>
                                        </span>
                                    )}
                                </div>
                                <button
                                    onClick={() => handleCreatePO(true)}
                                    disabled={creatingWarehousePO || whPoSelectedCount === 0}
                                    className="flex items-center gap-2 px-5 py-2 bg-orange-500 text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50"
                                >
                                    <ShoppingCart className="w-4 h-4" />
                                    {creatingWarehousePO ? "Membuat PO..." : `Buat PO Gudang (${whPoSelectedCount} item)`}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
