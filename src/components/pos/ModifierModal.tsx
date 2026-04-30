import React, { useState, useEffect, useMemo } from "react";
import { X } from "lucide-react";

export type ProductVariant = {
    id: string;
    productId: string;
    name: string;
    price: number;
    stock?: number;
    isActive?: boolean;
};

type Product = {
    id: string;
    name: string;
    category?: { name: string, id: string } | string | null;
    basePrice: number;
    gojekPrice?: number | null; 
    grabPrice?: number | null;
    imageUrl: string | null;
    hasModifiers?: boolean;
    modifierIds?: string | null;
    variants?: ProductVariant[];
};

export type DBModifierOption = {
    id: string;
    name: string;
    priceDelta: number;
    inventoryItemId: string | null;
};

export type DBModifier = {
    id: string;
    name: string;
    selectionMin?: number;
    options: DBModifierOption[];
};

export type PromoItem = {
    id: string;
    name: string;
    type: string;
    value: number;
};

export type Modifiers = {
    notes: string;
    options: DBModifierOption[];
    selectedPromoId?: string | null;
};

interface ModifierModalProps {
    isOpen: boolean;
    onClose: () => void;
    product: Product | null;
    availableModifiers: DBModifier[];
    promos?: PromoItem[];
    onConfirm: (product: Product, modifiers: Modifiers, variant?: ProductVariant) => void;
}

export default function ModifierModal({ isOpen, onClose, product, availableModifiers, promos, onConfirm }: ModifierModalProps) {
    const [selectedOptions, setSelectedOptions] = useState<Record<string, DBModifierOption>>({});
    const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(undefined);
    const [notes, setNotes] = useState("");
    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
    const [selectedPromoId, setSelectedPromoId] = useState<string | null>(null);

    // Identify which modifier groups apply to this specific product
    const activeModifiers = useMemo(() => {
        if (!product || !product.modifierIds) return [];
        try {
            const ids = JSON.parse(product.modifierIds) as string[];
            return availableModifiers.filter(m => ids.includes(m.id));
        } catch (error) {
            console.error("Failed to parse modifierIds for product:", product.id);
            return [];
        }
    }, [product, availableModifiers]);

    // Reset state and select the first option of each valid modifier group by default
    useEffect(() => {
        if (isOpen) {
            setNotes("");
            setSelectedPromoId(null);
            // Set first variant by default if variants exist
            if (product && product.variants && product.variants.length > 0) {
                setSelectedVariant(product.variants[0]);
            } else {
                setSelectedVariant(undefined);
            }

            setSelectedOptions({});
        }
    }, [isOpen, activeModifiers, product]);

    if (!isOpen || !product) return null;

    const handleSubmit = () => {
        const errors: Record<string, string> = {};
        activeModifiers.forEach(modGroup => {
            if ((modGroup.selectionMin ?? 0) >= 1 && !selectedOptions[modGroup.id]) {
                errors[modGroup.id] = `${modGroup.name} wajib dipilih`;
            }
        });
        if (Object.keys(errors).length > 0) {
            setValidationErrors(errors);
            return;
        }
        setValidationErrors({});
        // Enrich options with modifierName/optionName so the cart can display them
        const enrichedOptions = activeModifiers
            .filter(m => selectedOptions[m.id])
            .map(m => ({
                ...selectedOptions[m.id],
                modifierId: m.id,
                modifierName: m.name,
                optionName: selectedOptions[m.id].name,
            }));
        onConfirm(product, { notes, options: enrichedOptions, selectedPromoId }, selectedVariant);
        onClose();
    };

    const basePrice = selectedVariant ? selectedVariant.price : (product.basePrice || 0);
    const currentCalculatedPrice = basePrice + Object.values(selectedOptions).reduce((sum, opt) => sum + (opt.priceDelta || 0), 0);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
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

                <div className="p-6 space-y-6 overflow-y-auto">
                    {product.variants && product.variants.length > 0 && (
                        <div className="mb-2">
                            <label className="block text-sm font-bold text-gray-800 mb-3">Select Variant</label>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                                {product.variants.map((v) => {
                                    const isSelected = selectedVariant?.id === v.id;
                                    return (
                                        <button
                                            key={v.id}
                                            onClick={() => setSelectedVariant(v)}
                                            className={`w-full py-2.5 px-3 rounded-lg border font-semibold transition-all duration-150 active:scale-95 text-xs flex flex-col items-center justify-center ${isSelected ? "bg-bbc-primary border-bbc-primary text-white shadow-md" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                                        >
                                            <span>{v.name}</span>
                                            <span className={isSelected ? "text-white/80" : "text-gray-400"}>Rp {v.price.toLocaleString()}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {activeModifiers.map((modGroup) => (
                        <div key={modGroup.id}>
                            <label className="block text-sm font-bold text-gray-800 mb-3">
                                {modGroup.name}
                                {(modGroup.selectionMin ?? 0) >= 1 && <span className="text-red-500 ml-1">*</span>}
                            </label>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                                {modGroup.options.map((opt) => {
                                    const isSelected = selectedOptions[modGroup.id]?.id === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            onClick={() => { setSelectedOptions(prev => ({...prev, [modGroup.id]: opt})); setValidationErrors(prev => { const n = {...prev}; delete n[modGroup.id]; return n; }); }}
                                            className={`w-full py-2.5 px-3 rounded-lg border font-semibold transition-all duration-150 active:scale-95 text-xs flex flex-col items-center justify-center ${isSelected
                                                    ? "bg-bbc-primary border-bbc-primary text-white shadow-md"
                                                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                                                }`}
                                        >
                                            <span>{opt.name}</span>
                                            {opt.priceDelta > 0 && <span className={isSelected ? "text-white/80" : "text-gray-400"}>+Rp {opt.priceDelta.toLocaleString()}</span>}
                                        </button>
                                    );
                                })}
                            </div>
                            {validationErrors[modGroup.id] && (
                                <p className="text-red-500 text-xs mt-1 font-medium">{validationErrors[modGroup.id]}</p>
                            )}
                        </div>
                    ))}

                    {/* Discount from DB */}
                    {promos && promos.length > 0 && (
                        <div>
                            <label className="block text-sm font-bold text-gray-800 mb-3">Diskon (Opsional)</label>
                            <div className="grid grid-cols-1 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedPromoId(null)}
                                    className={`w-full py-2 px-3 rounded-lg border font-semibold text-xs text-left transition-all active:scale-95 ${!selectedPromoId ? 'border-bbc-primary bg-bbc-primary/5 text-bbc-primary' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}
                                >
                                    Tanpa Diskon
                                </button>
                                {promos.map(promo => (
                                    <button
                                        type="button"
                                        key={promo.id}
                                        onClick={() => setSelectedPromoId(selectedPromoId === promo.id ? null : promo.id)}
                                        className={`w-full py-2 px-3 rounded-lg border font-semibold text-xs flex justify-between items-center transition-all active:scale-95 ${selectedPromoId === promo.id ? 'border-bbc-primary bg-bbc-primary/5 text-bbc-primary' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}
                                    >
                                        <span>{promo.name}</span>
                                        <span className="font-bold">{promo.type === 'PERCENTAGE' ? `${promo.value}%` : `Rp ${promo.value.toLocaleString('id-ID')}`}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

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
                <div className="p-4 border-t border-gray-100 bg-gray-50 shrink-0">
                    <button
                        onClick={handleSubmit}
                        className="w-full py-3.5 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-opacity-90 active:scale-[0.98] transition-all"
                    >
                        Add to Cart - Rp {currentCalculatedPrice.toLocaleString("id-ID")}
                    </button>
                </div>
            </div>
        </div>
    );
}
