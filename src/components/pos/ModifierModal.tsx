import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

type Product = {
    id: string;
    name: string;
    category?: { name: string, id: string } | string | null;
    basePrice: number;
    gojekPrice?: number | null; grabPrice?: number | null;
    imageUrl: string | null;
    hasModifiers?: boolean;
};

export type Modifiers = {
    ice: "Less" | "Normal" | "Extra";
    sugar: "Less" | "Normal" | "Extra";
    notes: string;
};

interface ModifierModalProps {
    isOpen: boolean;
    onClose: () => void;
    product: Product | null;
    onConfirm: (product: Product, modifiers: Modifiers) => void;
}

export default function ModifierModal({ isOpen, onClose, product, onConfirm }: ModifierModalProps) {
    const [ice, setIce] = useState<"Less" | "Normal" | "Extra">("Normal");
    const [sugar, setSugar] = useState<"Less" | "Normal" | "Extra">("Normal");
    const [notes, setNotes] = useState("");

    // Reset state when modal opens with a new product
    useEffect(() => {
        if (isOpen) {
            setIce("Normal");
            setSugar("Normal");
            setNotes("");
        }
    }, [isOpen]);

    if (!isOpen || !product) return null;

    const handleSubmit = () => {
        onConfirm(product, { ice, sugar, notes });
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                    <div>
                        <h2 className="text-xl font-bold font-open-sauce text-gray-900 leading-tight">
                            Customize Order
                        </h2>
                        <p className="text-sm text-bbc-primary font-bold mt-1">{product.name}</p>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 bg-white rounded-full shadow-sm">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 space-y-6">
                    {/* Ice Level */}
                    <div>
                        <label className="block text-sm font-bold text-gray-800 mb-3">🧊 Ice Level</label>
                        <div className="flex gap-3">
                            {["Less", "Normal", "Extra"].map((level) => (
                                <button
                                    key={`ice-${level}`}
                                    onClick={() => setIce(level as any)}
                                    className={`flex-1 py-2.5 rounded-lg border font-semibold transition-all duration-150 active:scale-95 ${ice === level
                                            ? "bg-bbc-primary border-bbc-primary text-white shadow-md"
                                            : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                                        }`}
                                >
                                    {level}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Sugar Level */}
                    <div>
                        <label className="block text-sm font-bold text-gray-800 mb-3">🍬 Sugar Level</label>
                        <div className="flex gap-3">
                            {["Less", "Normal", "Extra"].map((level) => (
                                <button
                                    key={`sugar-${level}`}
                                    onClick={() => setSugar(level as any)}
                                    className={`flex-1 py-2.5 rounded-lg border font-semibold transition-all duration-150 active:scale-95 ${sugar === level
                                            ? "bg-bbc-primary border-bbc-primary text-white shadow-md"
                                            : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                                        }`}
                                >
                                    {level}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Notes */}
                    <div>
                        <label className="block text-sm font-bold text-gray-800 mb-2">📝 Additional Notes (Optional)</label>
                        <input
                            type="text"
                            placeholder="e.g. Pisah es, jangan dikocok"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary bg-gray-50 focus:bg-white transition-colors"
                        />
                    </div>
                </div>

                {/* Footer Action */}
                <div className="p-4 border-t border-gray-100 bg-gray-50">
                    <button
                        onClick={handleSubmit}
                        className="w-full py-3.5 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-opacity-90 active:scale-[0.98] transition-all"
                    >
                        Add to Cart - Rp {product.basePrice.toLocaleString("id-ID")}
                    </button>
                </div>
            </div>
        </div>
    );
}
