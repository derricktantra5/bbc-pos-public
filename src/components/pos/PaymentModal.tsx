"use client";

import { useState } from "react";
import { X, Banknote, CreditCard, QrCode } from "lucide-react";
import Image from "next/image";

type Props = {
    isOpen: boolean;
    onClose: () => void;
    total: number;
    grabTotal?: number;
    gojekTotal?: number;
    baristaTotal?: number;
    showBarista?: boolean;
    onConfirm: (method: string, finalTotal: number, notes?: string) => void;
    isLoading?: boolean;
};

export default function PaymentModal({ isOpen, onClose, total, grabTotal, gojekTotal, baristaTotal, showBarista = false, onConfirm, isLoading = false }: Props) {
    const [selectedMethod, setSelectedMethod] = useState<string>("EDC_BCA");
    const [notes, setNotes] = useState("");

    if (!isOpen) return null;

    let displayTotal = total;
    if (selectedMethod === "GRABFOOD" && grabTotal !== undefined) {
        displayTotal = grabTotal;
    } else if (selectedMethod === "GOFOOD" && gojekTotal !== undefined) {
        displayTotal = gojekTotal;
    } else if (selectedMethod === "BARISTA" && baristaTotal !== undefined) {
        displayTotal = baristaTotal;
    }

    const allMethods = [
        { id: "EDC_BCA", label: "EDC BCA", icon: <CreditCard className="w-6 h-6" /> },
        { id: "EDC_MANDIRI", label: "EDC Mandiri", icon: <CreditCard className="w-6 h-6" /> },
        { id: "BARISTA", label: "Barista", icon: <Banknote className="w-6 h-6" />, baristaOnly: true },
        { id: "GRABFOOD", label: "GrabFood", icon: <Image src="/assets/images/mascot_logo_dark.png" alt="Grab" width={24} height={24} className="opacity-70" /> },
        { id: "GOFOOD", label: "GoFood", icon: <Image src="/assets/images/mascot_logo_dark.png" alt="Gojek" width={24} height={24} className="opacity-70" /> },
    ];
    const methods = allMethods.filter(m => !m.baristaOnly || showBarista);

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <h2 className="text-xl font-bold font-open-sauce text-gray-900">Payment Method</h2>
                    <button onClick={onClose} disabled={isLoading} className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-500 disabled:opacity-50">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6">
                    <div className="mb-6 text-center">
                        <p className="text-gray-500 font-medium mb-1">Total to Pay</p>
                        <p className="text-4xl font-black text-bbc-primary leading-none">Rp {displayTotal.toLocaleString("id-ID")}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-8">
                        {methods.map(method => (
                            <button
                                key={method.id}
                                onClick={() => setSelectedMethod(method.id)}
                                disabled={isLoading}
                                className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${selectedMethod === method.id
                                    ? "border-bbc-primary bg-bbc-primary/5 text-bbc-primary"
                                    : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50"
                                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                <div className={selectedMethod === method.id ? "text-bbc-primary" : "text-gray-500"}>
                                    {method.icon}
                                </div>
                                <span className="font-bold">{method.label}</span>
                            </button>
                        ))}
                    </div>

                    {(selectedMethod === 'GRABFOOD' || selectedMethod === 'GOFOOD') && (
                        <div className="mb-8 p-4 bg-orange-50 rounded-xl border border-orange-200 text-center">
                            <p className="text-sm font-bold text-orange-900 mb-1">Platform Markup Applied</p>
                            <p className="text-xs text-orange-700 font-medium">The total has been automatically recalculated to include the {selectedMethod} markup percentage set in the backoffice.</p>
                        </div>
                    )}

                    {selectedMethod === 'BARISTA' && (
                        <div className="mb-8 p-4 bg-purple-50 rounded-xl border border-purple-200 text-center">
                            <p className="text-sm font-bold text-purple-900 mb-1">Barista Special Pricing</p>
                            <p className="text-xs text-purple-700 font-medium">Special prices applied for pastry and IQOS items</p>
                        </div>
                    )}

                    <div className="mb-4">
                        <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Catatan (opsional)"
                            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary resize-none bg-gray-50 focus:bg-white transition-colors"
                            rows={2}
                            disabled={isLoading}
                        />
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            disabled={isLoading}
                            className="flex-1 py-4 bg-gray-100 text-gray-700 rounded-xl font-bold text-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={() => onConfirm(selectedMethod, displayTotal, notes || undefined)}
                            disabled={isLoading}
                            className="flex-[2] py-4 bg-bbc-primary text-white rounded-xl font-bold text-lg shadow-md hover:bg-bbc-primary/90 transition-all active:scale-[0.98] disabled:opacity-80 disabled:cursor-not-allowed disabled:active:scale-100 flex justify-center items-center"
                        >
                            {isLoading ? (
                                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                            ) : (
                                "Complete Transaction"
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
