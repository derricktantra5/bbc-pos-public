"use client";

import React, { useState, useEffect } from "react";
import { X, Save, FileText } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

interface ReceivePOModalProps {
    isOpen: boolean;
    po: any;
    onClose: () => void;
    onSuccess: () => void;
}

export default function ReceivePOModal({ isOpen, po, onClose, onSuccess }: ReceivePOModalProps) {
    const { showAlert, showConfirm } = useAlert();
    const [receiveData, setReceiveData] = useState<{poItemId: string, quantityReceived: number, name: string, max: number, unit: string}[]>([]);
    const [isCredit, setIsCredit] = useState(true);
    const [invoiceNumber, setInvoiceNumber] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (isOpen && po) {
            setReceiveData(po.items.map((i: any) => ({
                poItemId: i.id,
                name: i.inventoryItem?.name || 'Unknown',
                unit: i.inventoryItem?.purchaseUnit || i.inventoryItem?.unit || 'pcs',
                quantityReceived: i.quantityOrdered - i.quantityReceived > 0
                    ? (i.quantityOrdered - i.quantityReceived)
                    : 0,
                max: i.quantityOrdered - i.quantityReceived
            })));
            setIsCredit(true);
            setInvoiceNumber("");
        }
    }, [isOpen, po]);

    if (!isOpen || !po) return null;

    const totalValue = receiveData.reduce((sum, d) => {
        const poItem = po.items.find((i: any) => i.id === d.poItemId);
        return sum + (d.quantityReceived * (poItem?.unitPrice ?? 0));
    }, 0);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const payloadItems = receiveData.filter(d => d.quantityReceived > 0);
        if (payloadItems.length === 0) {
            showAlert("Isi minimal satu quantity yang diterima.", { type: "error" });
            return;
        }

        const confirmed = await showConfirm(
            `Terima barang senilai Rp ${totalValue.toLocaleString("id-ID")}?\n\nJurnal: Debit Persediaan → Credit ${isCredit ? "Hutang Supplier (AP)" : "Kas"}. Moving Average Cost akan diupdate otomatis.`,
            { title: "Konfirmasi Penerimaan" }
        );
        if (!confirmed) return;

        setIsLoading(true);
        try {
            const res = await fetch(`/api/purchase-orders/${po.id}/receive`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    items: payloadItems,
                    isCredit,
                    invoiceNumber: invoiceNumber.trim() || null,
                })
            });

            if (!res.ok) throw new Error("Gagal menerima PO");
            showAlert("Barang berhasil diterima. Stock & Ledger diupdate.", { type: "success" });
            onSuccess();
        } catch (error: any) {
            console.error(error);
            showAlert("Error saat menerima PO", { type: "error" });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Terima Barang (Surat Jalan)</h2>
                        <p className="text-sm text-gray-500">
                            PO #{po.id.split('-')[0]} · {po.supplier?.name ?? '-'} · {po.location?.name ?? '-'}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                        <X className="w-5 h-5 text-gray-500" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto flex-1 bg-gray-50 space-y-4">
                    <form id="receiveForm" onSubmit={handleSubmit} className="space-y-4">

                        {/* Invoice Number */}
                        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                            <label className="block text-sm font-semibold text-gray-800 mb-2 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-gray-500" />
                                Nomor Faktur / Surat Jalan Supplier
                            </label>
                            <input
                                type="text"
                                value={invoiceNumber}
                                onChange={e => setInvoiceNumber(e.target.value)}
                                placeholder="Contoh: INV-2026-04-001 (opsional)"
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/30"
                            />
                        </div>

                        {/* Items */}
                        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                            <h3 className="font-semibold text-gray-800 mb-4">Qty Diterima</h3>
                            <div className="space-y-3">
                                {receiveData.map((item, idx) => {
                                    const poItem = po.items.find((i: any) => i.id === item.poItemId);
                                    const subtotal = item.quantityReceived * (poItem?.unitPrice ?? 0);
                                    return (
                                        <div key={item.poItemId} className="flex items-center gap-4">
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-700 truncate">{item.name}</p>
                                                <p className="text-xs text-gray-400">
                                                    Sisa: {item.max} {item.unit} · Rp {(poItem?.unitPrice ?? 0).toLocaleString("id-ID")}/{item.unit}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden bg-white w-28">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        max={item.max}
                                                        value={item.quantityReceived}
                                                        onChange={e => {
                                                            const rv = [...receiveData];
                                                            rv[idx].quantityReceived = Number(e.target.value);
                                                            setReceiveData(rv);
                                                        }}
                                                        className="w-full text-center py-2 text-sm focus:outline-none px-2"
                                                    />
                                                </div>
                                                <span className="text-xs text-gray-500 w-10">{item.unit}</span>
                                                <span className="text-xs text-gray-500 w-24 text-right">
                                                    Rp {subtotal.toLocaleString("id-ID")}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="mt-3 pt-3 border-t border-gray-100 flex justify-between text-sm font-semibold text-gray-700">
                                <span>Nilai diterima</span>
                                <span className="text-bbc-primary">Rp {totalValue.toLocaleString("id-ID")}</span>
                            </div>
                        </div>

                        {/* Payment Method */}
                        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                            <h3 className="font-semibold text-gray-800 mb-2">Metode Pembayaran</h3>
                            <label className="flex items-center gap-3 p-3 border border-gray-100 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                                <input
                                    type="checkbox"
                                    checked={isCredit}
                                    onChange={e => setIsCredit(e.target.checked)}
                                    className="w-5 h-5 text-bbc-primary rounded focus:ring-bbc-primary"
                                />
                                <div>
                                    <p className="text-sm font-medium text-gray-800">Hutang Supplier (Accounts Payable)</p>
                                    <p className="text-xs text-gray-500">Credit AP · bayar belakangan. Unchecked = langsung debit kas.</p>
                                </div>
                            </label>
                        </div>
                    </form>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3 bg-white rounded-b-xl">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                    >
                        Batal
                    </button>
                    <button
                        type="submit"
                        form="receiveForm"
                        disabled={isLoading}
                        className="px-6 py-2 bg-bbc-primary hover:bg-bbc-primary/90 text-white rounded-lg flex items-center gap-2 font-semibold shadow-sm disabled:opacity-50"
                    >
                        <Save className="w-4 h-4" />
                        {isLoading ? "Menyimpan..." : "Konfirmasi Terima"}
                    </button>
                </div>
            </div>
        </div>
    );
}
