"use client";

import React, { useState, useEffect } from "react";
import { X, Save } from "lucide-react";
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
    const [isCredit, setIsCredit] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (isOpen && po) {
            setReceiveData(po.items.map((i: any) => ({
                poItemId: i.id,
                name: i.inventoryItem?.name || 'Unknown',
                unit: i.inventoryItem?.unit || 'pcs',
                quantityReceived: i.quantityOrdered - i.quantityReceived > 0 ? (i.quantityOrdered - i.quantityReceived) : 0,
                max: i.quantityOrdered - i.quantityReceived
            })));
            setIsCredit(true);
        }
    }, [isOpen, po]);

    if (!isOpen || !po) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        const payloadItems = receiveData.filter(d => d.quantityReceived > 0);
        if (payloadItems.length === 0) {
            showAlert("Please input at least one quantity to receive");
            return;
        }

        const confirmed = await showConfirm(`Are you sure you want to receive these items? This will update Moving Average Cost and automatically post to Ledger (Debit: Inventory, Credit: ${isCredit ? 'Hutang / Accounts Payable' : 'Cash'}).`, { title: "Confirm Receipt" });
        if (!confirmed) return;

        setIsLoading(true);
        try {
            const res = await fetch(`/api/purchase-orders/${po.id}/receive`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    items: payloadItems,
                    isCredit
                })
            });

            if (!res.ok) throw new Error("Failed to receive PO");
            showAlert("Successfully received items and logged to Stock Ledger & General Ledger!", { type: "success" });
            onSuccess();
        } catch (error: any) {
            console.error(error);
            showAlert("Error receiving PO", { type: "error" });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl max-h-[90vh] flex flex-col">
                <div className="flex justify-between items-center p-6 border-b border-gray-200">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Receive Partial / Full PO</h2>
                        <p className="text-sm text-gray-500">Document: {po.id.split('-')[0]}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                        <X className="w-5 h-5 text-gray-500" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto flex-1 bg-gray-50">
                    <form id="receiveForm" onSubmit={handleSubmit} className="space-y-6">
                        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                            <h3 className="font-semibold text-gray-800 mb-4">Items Received (Surat Jalan)</h3>
                            <div className="space-y-4">
                                {receiveData.map((item, idx) => (
                                    <div key={item.poItemId} className="flex items-center gap-4">
                                        <div className="flex-1">
                                            <p className="text-sm font-medium text-gray-700">{item.name}</p>
                                            <p className="text-xs text-gray-500">Unreceived Balance: {item.max} {item.unit}</p>
                                        </div>
                                        <div className="w-32">
                                            <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden bg-white">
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
                                                    className="w-full text-center py-2 text-sm focus:outline-none"
                                                />
                                            </div>
                                        </div>
                                        <div className="w-16 text-xs text-gray-500">{item.unit}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                            <h3 className="font-semibold text-gray-800 mb-2">Payment Method for Received Value</h3>
                            <label className="flex items-center gap-3 p-3 border border-gray-100 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                                <input 
                                    type="checkbox" 
                                    checked={isCredit} 
                                    onChange={e => setIsCredit(e.target.checked)}
                                    className="w-5 h-5 text-bbc-primary rounded focus:ring-bbc-primary"
                                />
                                <div>
                                    <p className="text-sm font-medium text-gray-800">Record as Accounts Payable (Hutang Supplier)</p>
                                    <p className="text-xs text-gray-500">Credit AP Liability account instead of Cash.</p>
                                </div>
                            </label>
                        </div>
                    </form>
                </div>

                <div className="p-6 border-t border-gray-200 flex justify-end gap-3 bg-white">
                    <button 
                        type="button" 
                        onClick={onClose}
                        className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                    >
                        Cancel
                    </button>
                    <button 
                        type="submit" 
                        form="receiveForm"
                        disabled={isLoading}
                        className="px-6 py-2 bg-bbc-primary hover:bg-blue-900 text-white rounded-lg flex items-center gap-2 font-medium"
                    >
                        <Save className="w-4 h-4" />
                        {isLoading ? "Saving..." : "Confirm Receive"}
                    </button>
                </div>
            </div>
        </div>
    );
}