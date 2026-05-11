"use client";

import { useEffect, useState } from "react";
import { Trash2, Edit3, ChevronDown, ChevronUp, PackagePlus, RefreshCw, X, Plus, Save } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

type DirectReceive = {
    id: string;
    date: string;
    totalAmount: number;
    locationId: string;
    location: { name: string; type: string };
    supplier: { id: string; name: string } | null;
    legacySupplier: string | null;
    items: {
        id: string;
        quantityReceived: number;
        unitPrice: number;
        inventoryItem: { id: string; name: string; unit: string; purchaseUnit: string | null };
    }[];
    receipts: { id: string; invoiceNumber: string | null }[];
};

const fmtRp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
const fmtDate = (s: string) => new Date(s).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function DirectReceivesPage() {
    const { showAlert, showConfirm } = useAlert();
    const [list, setList] = useState<DirectReceive[]>([]);
    const [loading, setLoading] = useState(true);
    const [expanded, setExpanded] = useState<string | null>(null);

    // Edit modal state
    const [editing, setEditing] = useState<DirectReceive | null>(null);
    const [editLines, setEditLines] = useState<{ inventoryItemId: string; name: string; quantity: number; unitPrice: number; unit: string }[]>([]);
    const [editInvoice, setEditInvoice] = useState("");
    const [saving, setSaving] = useState(false);

    const startEdit = (dr: DirectReceive) => {
        setEditing(dr);
        setEditLines(dr.items.map(it => ({
            inventoryItemId: it.inventoryItem.id,
            name: it.inventoryItem.name,
            quantity: it.quantityReceived,
            unitPrice: it.unitPrice,
            unit: it.inventoryItem.purchaseUnit || it.inventoryItem.unit,
        })));
        setEditInvoice(dr.receipts[0]?.invoiceNumber || "");
    };

    const updateEditLine = (idx: number, patch: Partial<typeof editLines[number]>) => {
        setEditLines(prev => prev.map((l, i) => i === idx ? { ...l, ...patch } : l));
    };

    const removeEditLine = (idx: number) => {
        setEditLines(prev => prev.filter((_, i) => i !== idx));
    };

    const saveEdit = async () => {
        if (!editing) return;
        if (editLines.length === 0) {
            showAlert("Min 1 item", { type: "error" });
            return;
        }
        setSaving(true);
        try {
            const res = await fetch(`/api/inventory/direct-receives/${editing.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    locationId: editing.locationId,
                    supplierId: editing.supplier?.id,
                    invoiceNumber: editInvoice.trim() || undefined,
                    items: editLines.map(l => ({ inventoryItemId: l.inventoryItemId, quantity: l.quantity, unitPrice: l.unitPrice })),
                }),
            });
            if (!res.ok) {
                const e = await res.json();
                throw new Error(e.error || "Failed");
            }
            const data = await res.json();
            showAlert(`Updated! New PO id: ${data.newPoId.substring(0, 8)}...`, { type: "success" });
            setEditing(null);
            load();
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setSaving(false);
        }
    };

    const load = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/inventory/direct-receives");
            if (!res.ok) throw new Error("Failed to load");
            setList(await res.json());
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const handleDelete = async (id: string) => {
        const ok = await showConfirm("Hapus direct receive ini? Stock akan di-revert + journal di-delete.", { title: "Konfirmasi" });
        if (!ok) return;
        const res = await fetch(`/api/inventory/direct-receives/${id}`, { method: "DELETE" });
        if (res.ok) {
            showAlert("Receive dihapus, stock direvert", { type: "success" });
            load();
        } else {
            const e = await res.json();
            showAlert(e.error || "Failed", { type: "error" });
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="flex justify-between items-start bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-orange-100 text-orange-600 rounded-xl">
                        <PackagePlus className="w-7 h-7" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Direct Receive History</h1>
                        <p className="text-gray-500 text-sm mt-1">Walk-in / off-PO deliveries — review, edit, delete</p>
                    </div>
                </div>
                <button onClick={load} className="p-2 bg-gray-50 text-gray-600 border rounded-lg hover:bg-gray-100" title="Refresh">
                    <RefreshCw className="w-5 h-5" />
                </button>
            </div>

            {loading && <div className="text-center text-gray-400 p-12">Loading...</div>}

            {!loading && list.length === 0 && (
                <div className="text-center text-gray-400 bg-white rounded-2xl border border-gray-100 p-12">
                    Belum ada direct receive. Lewat <a href="/mobile/direct-receive" className="text-bbc-primary underline">/mobile/direct-receive</a> untuk input.
                </div>
            )}

            <div className="space-y-3">
                {list.map(dr => {
                    const isOpen = expanded === dr.id;
                    return (
                        <div key={dr.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                            <div
                                className="p-4 flex justify-between items-center hover:bg-gray-50 cursor-pointer"
                                onClick={() => setExpanded(isOpen ? null : dr.id)}
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs font-bold bg-orange-100 text-orange-700 px-2 py-0.5 rounded">DIRECT</span>
                                        <span className="font-bold text-gray-900">{dr.supplier?.name || dr.legacySupplier || "—"}</span>
                                        <span className="text-xs text-gray-400">→ {dr.location.name}</span>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs text-gray-500">
                                        <span>{fmtDate(dr.date)}</span>
                                        <span>·</span>
                                        <span>{dr.items.length} item</span>
                                        <span>·</span>
                                        <span className="font-bold text-gray-700">{fmtRp(dr.totalAmount)}</span>
                                        {dr.receipts[0]?.invoiceNumber && (
                                            <>
                                                <span>·</span>
                                                <span className="font-mono">SJ: {dr.receipts[0].invoiceNumber}</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); startEdit(dr); }}
                                        title="Edit"
                                        className="p-2 text-blue-500 hover:bg-blue-50 rounded"
                                    >
                                        <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleDelete(dr.id); }}
                                        title="Hapus + revert stock"
                                        className="p-2 text-red-500 hover:bg-red-50 rounded"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                    {isOpen ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                                </div>
                            </div>

                            {isOpen && (
                                <div className="border-t bg-gray-50 p-4">
                                    <table className="w-full text-sm">
                                        <thead className="text-xs uppercase text-gray-500">
                                            <tr>
                                                <th className="text-left py-2">Item</th>
                                                <th className="text-right py-2">Qty</th>
                                                <th className="text-right py-2">Harga / unit</th>
                                                <th className="text-right py-2">Subtotal</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {dr.items.map(it => (
                                                <tr key={it.id}>
                                                    <td className="py-2 font-medium text-gray-800">{it.inventoryItem.name}</td>
                                                    <td className="py-2 text-right font-mono">{it.quantityReceived} {it.inventoryItem.purchaseUnit || it.inventoryItem.unit}</td>
                                                    <td className="py-2 text-right font-mono text-gray-600">{fmtRp(it.unitPrice)}</td>
                                                    <td className="py-2 text-right font-mono font-bold text-gray-800">{fmtRp(it.quantityReceived * it.unitPrice)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot className="border-t-2 border-gray-200">
                                            <tr>
                                                <td colSpan={3} className="py-2 text-right text-xs uppercase font-bold text-gray-500">Total</td>
                                                <td className="py-2 text-right font-mono font-bold text-bbc-primary">{fmtRp(dr.totalAmount)}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Edit Modal */}
            {editing && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-auto">
                        <div className="flex justify-between items-center p-5 border-b">
                            <div>
                                <h2 className="font-bold text-lg flex items-center gap-2">
                                    <Edit3 className="w-5 h-5 text-blue-500" /> Edit Direct Receive
                                </h2>
                                <p className="text-xs text-gray-500 mt-1">{editing.supplier?.name || editing.legacySupplier} → {editing.location.name}</p>
                            </div>
                            <button onClick={() => setEditing(null)}><X className="w-5 h-5 text-gray-400" /></button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs">
                                ⚠️ Edit ini akan REVERSE direct receive lama (revert stock + hapus journal) lalu CREATE baru. Stock + Moving Avg Cost akan dihitung ulang.
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Invoice Number (opt)</label>
                                <input
                                    type="text"
                                    value={editInvoice}
                                    onChange={e => setEditInvoice(e.target.value)}
                                    className="w-full border rounded-lg p-2 text-sm"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-gray-500 uppercase">Items</label>
                                {editLines.map((l, i) => (
                                    <div key={i} className="border rounded-lg p-3 bg-gray-50">
                                        <div className="flex justify-between items-start mb-2">
                                            <div>
                                                <p className="font-bold text-sm text-gray-900">{l.name}</p>
                                                <p className="text-[10px] text-gray-500 uppercase">{l.unit}</p>
                                            </div>
                                            <button onClick={() => removeEditLine(i)} className="text-red-500 p-1 hover:bg-red-50 rounded">
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="text-[10px] text-gray-500 uppercase font-bold">Qty</label>
                                                <input
                                                    type="number"
                                                    min="0.01"
                                                    step="0.01"
                                                    value={l.quantity}
                                                    onChange={e => updateEditLine(i, { quantity: Number(e.target.value) })}
                                                    className="w-full border p-2 rounded text-center font-mono font-bold"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[10px] text-gray-500 uppercase font-bold">Harga / unit</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={l.unitPrice}
                                                    onChange={e => updateEditLine(i, { unitPrice: Number(e.target.value) })}
                                                    className="w-full border p-2 rounded text-right font-mono font-bold"
                                                />
                                            </div>
                                        </div>
                                        <div className="text-right text-xs font-bold text-bbc-primary mt-2">
                                            {fmtRp(l.quantity * l.unitPrice)}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="bg-gray-50 rounded-lg p-3 flex justify-between items-center">
                                <span className="text-sm text-gray-500 font-semibold">Total</span>
                                <span className="font-mono font-black text-lg text-bbc-primary">
                                    {fmtRp(editLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0))}
                                </span>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setEditing(null)} className="flex-1 border rounded-lg py-2 text-sm font-medium text-gray-600 hover:bg-gray-50">Batal</button>
                                <button type="button" onClick={saveEdit} disabled={saving} className="flex-1 bg-bbc-primary text-white rounded-lg py-2 text-sm font-bold hover:bg-bbc-primary/90 disabled:opacity-50 flex items-center justify-center gap-2">
                                    <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
