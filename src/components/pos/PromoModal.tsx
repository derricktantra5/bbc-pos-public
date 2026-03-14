import React, { useState, useEffect } from "react";
import { X, Tag } from "lucide-react";

export type Promo = {
    id: string;
    name: string;
    scope: "GLOBAL" | "CATEGORY" | "ITEM";
    type: "PERCENTAGE" | "FLAT";
    value: number;
    isActive: boolean;
};

interface PromoModalProps {
    isOpen: boolean;
    onClose: () => void;
    onApplyPromo: (promo: Promo | null) => void;
    activePromo: Promo | null;
}

export default function PromoModal({ isOpen, onClose, onApplyPromo, activePromo }: PromoModalProps) {
    const [promos, setPromos] = useState<Promo[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (isOpen) {
            fetchPromos();
        }
    }, [isOpen]);

    const fetchPromos = async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/promos");
            if (res.ok) {
                const data: Promo[] = await res.json();
                setPromos(data.filter(p => p.isActive));
            }
        } catch (error) {
            console.error("Failed to fetch promos:", error);
        } finally {
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                    <div className="flex items-center gap-2">
                        <Tag className="w-5 h-5 text-bbc-primary" />
                        <h2 className="text-xl font-bold font-open-sauce text-gray-900 leading-tight">
                            Apply Promo
                        </h2>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 bg-white rounded-full shadow-sm">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6">
                    {isLoading ? (
                        <div className="py-8 text-center text-gray-500">Loading promos...</div>
                    ) : promos.length === 0 ? (
                        <div className="py-8 text-center text-gray-500">No active promos available.</div>
                    ) : (
                        <div className="space-y-3">
                            {promos.map((promo) => {
                                const isSelected = activePromo?.id === promo.id;
                                return (
                                    <button
                                        key={promo.id}
                                        onClick={() => {
                                            onApplyPromo(promo);
                                            onClose();
                                        }}
                                        className={`w-full flex items-center justify-between p-4 rounded-xl border transition-all active:scale-95 duration-150 ${isSelected 
                                            ? "border-bbc-primary bg-bbc-primary/5 shadow-md" 
                                            : "border-gray-200 hover:border-bbc-primary/50 hover:bg-gray-50/50"}`}
                                    >
                                        <div className="text-left">
                                            <p className={`font-bold ${isSelected ? "text-bbc-primary" : "text-gray-900"}`}>
                                                {promo.name}
                                            </p>
                                            <p className="text-sm text-gray-500 mt-1">
                                                {promo.scope === "GLOBAL" ? "All Items" : promo.scope} • {promo.type === "PERCENTAGE" ? `${promo.value}% Off` : `Rp ${promo.value.toLocaleString("id-ID")} Off`}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-between gap-3">
                    <button
                        onClick={() => {
                            onApplyPromo(null);
                            onClose();
                        }}
                        className="flex-1 py-3 text-red-600 font-semibold border border-red-200 rounded-xl hover:bg-red-50 transition-colors"
                    >
                        Remove Promo
                    </button>
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 bg-gray-900 text-white rounded-xl font-bold shadow-md hover:bg-gray-800 transition-all"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}