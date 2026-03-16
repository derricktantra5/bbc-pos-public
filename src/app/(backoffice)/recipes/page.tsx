"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, ChefHat, Save } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

interface ProductVariant {
    id: string;
    name: string;
    sku?: string | null;
    price: number;
}

interface Product {
    id: string;
    name: string;
    category?: { name: string, id: string } | string | null;
    variants?: ProductVariant[];
}

interface InventoryItem {
    id: string;
    name: string;
    unit: string;
}

interface RecipeRow {
    inventoryItemId: string;
    quantityNeeded: number;
}

interface RecipeDetail extends RecipeRow {
    id: string;
    inventoryItem: InventoryItem;
}

export default function RecipesPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [variants, setVariants] = useState<ProductVariant[]>([]);
    const [selectedVariantId, setSelectedVariantId] = useState<string>("");
    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
    const [selectedProductId, setSelectedProductId] = useState<string>("");
    const [rows, setRows] = useState<RecipeRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const { showAlert } = useAlert();

    useEffect(() => {
        fetch("/api/products").then(r => r.json()).then(setProducts);
        fetch("/api/inventory").then(r => r.json()).then(setInventoryItems);
    }, []);

    const loadRecipe = async (productId: string, variantId?: string) => {
        if (!productId) { setRows([]); return; }
        setLoading(true);
        try {
            const url = variantId 
                ? `/api/recipes/${productId}?variantId=${variantId}`
                : `/api/recipes/${productId}`;
            const res = await fetch(url);
            const data: RecipeDetail[] = await res.json();
            setRows(data.map(d => ({ inventoryItemId: d.inventoryItemId, quantityNeeded: d.quantityNeeded })));
        } catch { setRows([]); } finally { setLoading(false); }
    };

    const handleProductChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const id = e.target.value;
        setSelectedProductId(id);
        setSelectedVariantId(""); // Reset variant
        setRows([]);
        
        if (id) {
            const product = products.find(p => p.id === id);
            setVariants(product?.variants || []);
            loadRecipe(id); // load base recipe first
        } else {
            setVariants([]);
        }
    };

    const addRow = () => {
        setRows(prev => [...prev, { inventoryItemId: "", quantityNeeded: 0 }]);
    };

    const updateRow = (index: number, field: keyof RecipeRow, value: string | number) => {
        setRows(prev => prev.map((row, i) => i === index ? { ...row, [field]: value } : row));
    };

    const removeRow = (index: number) => {
        setRows(prev => prev.filter((_, i) => i !== index));
    };

    const saveRecipe = async () => {
        if (!selectedProductId) {
            showAlert("Please select a product first", { type: "warning" });
            return;
        }
        const validRows = rows.filter(r => r.inventoryItemId && r.quantityNeeded > 0);
        if (validRows.length === 0) {
            showAlert("Add at least one ingredient", { type: "warning" });
            return;
        }
        setSaving(true);
        try {
            const url = selectedVariantId
                ? `/api/recipes/${selectedProductId}?variantId=${selectedVariantId}`
                : `/api/recipes/${selectedProductId}`;
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ingredients: validRows, variantId: selectedVariantId || null }),
            });
            if (!res.ok) throw new Error("Failed");
            showAlert("Recipe saved successfully!", { type: "success" });
        } catch {
            showAlert("Error saving recipe", { type: "error" });
        } finally {
            setSaving(false);
        }
    };

    const getUnit = (itemId: string) => inventoryItems.find(i => i.id === itemId)?.unit || "—";

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Recipe Builder</h1>
                    <p className="text-gray-600 mt-1">Link products to their raw ingredients (Bill of Materials).</p>
                </div>
                <button onClick={saveRecipe} disabled={saving || !selectedProductId} className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150 disabled:opacity-40">
                    <Save className="w-5 h-5" />
                    {saving ? "Saving..." : "Save Recipe"}
                </button>
            </div>

            {/* Product Selector */}
            <div className="bg-white bg-texture-light rounded-xl shadow-md border border-gray-300 p-6">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Select Product</label>
                <select value={selectedProductId} onChange={handleProductChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary">
                    <option value="">— Choose a product —</option>
                    {products.map(p => (
                        <option key={p.id} value={p.id}>{p.name} ({typeof p.category === 'string' ? p.category : (p.category?.name || 'Uncategorized')})</option>
                    ))}
                </select>
            </div>

            {/* Ingredient Rows */}
            {selectedProductId && variants.length > 0 && (
                <div className="bg-white bg-texture-light rounded-xl shadow-md border border-gray-300 p-6">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Select Variant (Optional)</label>
                    <select 
                        value={selectedVariantId} 
                        onChange={(e) => {
                            setSelectedVariantId(e.target.value);
                            loadRecipe(selectedProductId, e.target.value);
                        }} 
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                    >
                        <option value="">— Base Recipe (No specific variant) —</option>
                        {variants.map(v => (
                            <option key={v.id} value={v.id}>
                                {v.name} {v.sku ? `(${v.sku})` : ''} - ${v.price.toFixed(2)}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* Ingredient Rows */}
            {selectedProductId && (
                <div className="bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-white/50 overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                        <h2 className="font-bold text-gray-800">Ingredients</h2>
                        <button onClick={addRow} className="flex items-center gap-2 px-3 py-1.5 text-sm bg-white border border-gray-300 text-gray-700 rounded-lg font-bold shadow-sm hover:bg-white/60 active:scale-95 transition-all duration-150">
                            <Plus className="w-4 h-4" /> Add Ingredient
                        </button>
                    </div>

                    {loading ? (
                        <div className="p-8 text-center text-gray-500">Loading recipe...</div>
                    ) : rows.length === 0 ? (
                        <div className="p-10 flex flex-col items-center text-gray-400">
                            <ChefHat className="w-10 h-10 mb-3 opacity-50" />
                            <p className="font-medium">No ingredients yet</p>
                            <p className="text-sm mt-1">Click &quot;Add Ingredient&quot; to start building the recipe.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse">
                                <thead>
                                    <tr className="bg-white/60 border-b border-gray-200/60 text-sm text-gray-600">
                                        <th className="px-6 py-3 text-left font-semibold">Ingredient</th>
                                        <th className="px-6 py-3 text-left font-semibold w-40">Quantity</th>
                                        <th className="px-6 py-3 text-left font-semibold w-24">Unit</th>
                                        <th className="px-4 py-3 w-12"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200/50">
                                    {rows.map((row, index) => (
                                        <tr key={index} className="hover:bg-white/60 transition-colors">
                                            <td className="px-6 py-3">
                                                <select value={row.inventoryItemId} onChange={(e) => updateRow(index, "inventoryItemId", e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary">
                                                    <option value="">— Select item —</option>
                                                    {inventoryItems.map(item => (
                                                        <option key={item.id} value={item.id}>{item.name}</option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="px-6 py-3">
                                                <input type="number" min="0" step="0.1" value={row.quantityNeeded || ""} onChange={(e) => updateRow(index, "quantityNeeded", Number(e.target.value))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                                            </td>
                                            <td className="px-6 py-3 text-gray-500 font-medium text-sm">{getUnit(row.inventoryItemId)}</td>
                                            <td className="px-4 py-3">
                                                <button onClick={() => removeRow(index)} className="p-1.5 text-gray-400 hover:text-red-500 transition-colors">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
