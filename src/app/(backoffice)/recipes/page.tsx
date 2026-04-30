"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Plus, Trash2, ChefHat, Save, Edit2, ChevronDown, ChevronUp, Search } from "lucide-react";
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

interface AllRecipeRow {
    productId: string;
    productName: string;
    categoryName: string;
    variantId: string | null;
    variantName: string;
    ingredientCount: number;
    cogs: number;
    ingredients: {
        name: string;
        quantity: number;
        unit: string;
        cost: number;
    }[];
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
    const [allRecipes, setAllRecipes] = useState<AllRecipeRow[]>([]);
    const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
    const [ingSearch, setIngSearch] = useState("");
    const [ingTypeFilter, setIngTypeFilter] = useState("");
    const { showAlert, showConfirm } = useAlert();

    const filteredInventoryItems = useMemo(() => {
        return inventoryItems.filter(item => {
            const matchesSearch = !ingSearch || item.name.toLowerCase().includes(ingSearch.toLowerCase());
            const matchesType = !ingTypeFilter || (item as any).type === ingTypeFilter;
            return matchesSearch && matchesType;
        });
    }, [inventoryItems, ingSearch, ingTypeFilter]);

    const fetchAllData = async () => {
        try {
            const [prodRes, invRes, recRes] = await Promise.all([
                fetch("/api/products"),
                fetch("/api/inventory"),
                fetch("/api/recipes")
            ]);
            
            const [pData, iData, rData] = await Promise.all([
                prodRes.json(),
                invRes.json(),
                recRes.json()
            ]);

            setProducts(pData);
            setInventoryItems(iData);
            setAllRecipes(rData);
        } catch (error) {
            console.error("Error fetching recipes page data:", error);
        }
    };

    useEffect(() => {
        fetchAllData();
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
            fetchAllData(); // Refresh table
        } catch {
            showAlert("Error saving recipe", { type: "error" });
        } finally {
            setSaving(false);
        }
    };

    const deleteRecipe = async (productId: string, variantId: string | null) => {
        const confirmed = await showConfirm("Are you sure you want to delete this recipe?", { destructive: true });
        if (!confirmed) return;

        try {
            const url = variantId 
                ? `/api/recipes/${productId}?variantId=${variantId}`
                : `/api/recipes/${productId}`;
            const res = await fetch(url, { method: "DELETE" });
            if (!res.ok) throw new Error("Failed");
            
            showAlert("Recipe deleted successfully", { type: "success" });
            fetchAllData(); // Refresh table
            
            // Clear builder if we deleted what was in it
            if (productId === selectedProductId && (variantId === selectedVariantId || (!variantId && !selectedVariantId))) {
                setRows([]);
            }
        } catch (error) {
            showAlert("Error deleting recipe", { type: "error" });
        }
    };

    const toggleExpand = (id: string) => {
        const next = new Set(expandedRows);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setExpandedRows(next);
    };

    const editRecipe = (recipe: AllRecipeRow) => {
        setSelectedProductId(recipe.productId);
        const product = products.find(p => p.id === recipe.productId);
        setVariants(product?.variants || []);
        setSelectedVariantId(recipe.variantId || "");
        
        // Window scroll to top so they see the editor
        window.scrollTo({ top: 0, behavior: 'smooth' });
        
        loadRecipe(recipe.productId, recipe.variantId || "");
    };

    const getUnit = (itemId: string) => inventoryItems.find(i => i.id === itemId)?.unit || "—";

    return (
        <div className="space-y-6 pb-20">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Recipe Builder</h1>
                    <p className="text-gray-600 mt-1">Link products to their raw ingredients (Bill of Materials).</p>
                </div>
                <button 
                    onClick={saveRecipe} 
                    disabled={saving || !selectedProductId} 
                    className="flex items-center gap-2 px-6 py-3 bg-bbc-primary text-white rounded-xl font-bold shadow-lg active:scale-95 transition-all duration-150 disabled:opacity-40"
                >
                    <Save className="w-5 h-5" />
                    {saving ? "Saving..." : "Save Recipe"}
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left: Product Selector */}
                <div className="space-y-6">
                    <div className="bg-white bg-texture-light rounded-xl shadow-md border border-gray-200 p-6">
                        <h2 className="text-lg font-bold text-gray-800 mb-4 border-b border-gray-100 pb-2">Step 1: Select Product</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Target Product</label>
                                <select 
                                    value={selectedProductId} 
                                    onChange={handleProductChange} 
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                                >
                                    <option value="">— Choose a product —</option>
                                    {products.map(p => (
                                        <option key={p.id} value={p.id}>{p.name} ({typeof p.category === 'string' ? p.category : (p.category?.name || 'Uncategorized')})</option>
                                    ))}
                                </select>
                            </div>

                            {selectedProductId && variants.length > 0 && (
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Target Variant (Optional)</label>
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
                                                {v.name} {v.sku ? `(${v.sku})` : ''} - Rp {v.price.toLocaleString("id-ID")}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right: Ingredient Builder */}
                <div className="space-y-6">
                    {selectedProductId ? (
                        <div className="bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col h-full">
                            <div className="px-6 py-4 border-b border-gray-200 bg-white/40 flex items-center justify-between">
                                <h2 className="font-bold text-gray-800 flex items-center gap-2">
                                    <ChefHat className="w-5 h-5 text-bbc-primary" />
                                    Step 2: Ingredients
                                </h2>
                                <button 
                                    onClick={addRow} 
                                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-white border border-gray-300 text-bbc-primary rounded-lg font-bold shadow-sm hover:bg-bbc-primary hover:text-white transition-all duration-200"
                                >
                                    <Plus className="w-4 h-4" /> Add Line
                                </button>
                            </div>

                            {/* Ingredient search + type filter */}
                            <div className="px-4 py-3 bg-gray-50/80 border-b border-gray-100 flex gap-2">
                                <div className="relative flex-1">
                                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Cari bahan..."
                                        value={ingSearch}
                                        onChange={e => setIngSearch(e.target.value)}
                                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-bbc-primary bg-white"
                                    />
                                </div>
                                <select
                                    value={ingTypeFilter}
                                    onChange={e => setIngTypeFilter(e.target.value)}
                                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:border-bbc-primary text-gray-600"
                                >
                                    <option value="">Semua Tipe</option>
                                    <option value="INGREDIENT">Ingredient</option>
                                    <option value="SEMI_FINISHED">Semi-Finished</option>
                                    <option value="SUPPLY">Supply</option>
                                    <option value="PASTRY">Pastry</option>
                                </select>
                            </div>

                            {loading ? (
                                <div className="p-8 text-center text-gray-500 italic">Fetching current recipe data...</div>
                            ) : rows.length === 0 ? (
                                <div className="p-12 text-center text-gray-400">
                                    <p className="font-medium">No ingredients added yet</p>
                                    <p className="text-xs mt-1">Click &quot;Add Line&quot; to begin mapping components.</p>
                                </div>
                            ) : (
                                <div className="max-h-[400px] overflow-y-auto">
                                    <table className="w-full border-collapse">
                                        <thead className="sticky top-0 bg-white/90 backdrop-blur z-10">
                                            <tr className="border-b border-gray-100 text-[10px] text-gray-400 uppercase tracking-wider font-bold">
                                                <th className="px-4 py-2 text-left">Inventory Item</th>
                                                <th className="px-4 py-2 text-left w-24">Qty</th>
                                                <th className="px-4 py-2 text-left w-20">Unit</th>
                                                <th className="px-2 py-2"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {rows.map((row, index) => (
                                                <tr key={index} className="hover:bg-bbc-primary/5 transition-colors group">
                                                    <td className="px-4 py-2">
                                                        <select
                                                            value={row.inventoryItemId}
                                                            onChange={(e) => updateRow(index, "inventoryItemId", e.target.value)}
                                                            className="w-full border-none bg-transparent text-sm focus:ring-0 font-medium text-gray-700"
                                                        >
                                                            <option value="">Pilih bahan{ingSearch ? ` (${filteredInventoryItems.length} hasil)` : ""}...</option>
                                                            {filteredInventoryItems.map(item => (
                                                                <option key={item.id} value={item.id}>{item.name}</option>
                                                            ))}
                                                        </select>
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        <input 
                                                            type="number" 
                                                            min="0" 
                                                            step="0.1" 
                                                            placeholder="0"
                                                            value={row.quantityNeeded || ""} 
                                                            onChange={(e) => updateRow(index, "quantityNeeded", Number(e.target.value))} 
                                                            className="w-full border-b border-transparent focus:border-bbc-primary bg-transparent py-1 text-sm focus:outline-none transition-colors" 
                                                        />
                                                    </td>
                                                    <td className="px-4 py-2 text-gray-400 text-xs font-semibold uppercase">{getUnit(row.inventoryItemId)}</td>
                                                    <td className="px-2 py-2">
                                                        <button 
                                                            onClick={() => removeRow(index)} 
                                                            className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                                                        >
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
                    ) : (
                        <div className="h-full bg-gray-50/50 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center p-12 text-center text-gray-400">
                            <ChefHat className="w-16 h-16 mb-4 opacity-10" />
                            <h3 className="text-lg font-bold text-gray-500">No Product Selected</h3>
                            <p className="text-sm max-w-xs mx-auto">Select a product from the list to start building or editing its recipe.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom: All Recipes Table */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-bold font-open-sauce text-gray-800">Saved Recipes</h2>
                    <span className="text-sm text-gray-500 font-medium">{allRecipes.length} recipes defined</span>
                </div>

                <div className="bg-white bg-texture-light rounded-xl shadow-md border border-gray-300 overflow-hidden">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <th className="px-6 py-4">Product / Category</th>
                                <th className="px-6 py-4">Variant</th>
                                <th className="px-6 py-4 text-center">Ingredients</th>
                                <th className="px-6 py-4 text-right">COGS</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {allRecipes.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-400 italic">No recipes have been built yet.</td>
                                </tr>
                            ) : (
                                allRecipes.map((recipe) => {
                                    const expandedKey = `${recipe.productId}-${recipe.variantId}`;
                                    const isExpanded = expandedRows.has(expandedKey);
                                    
                                    return (
                                        <React.Fragment key={expandedKey}>
                                            <tr className="hover:bg-gray-50 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className="font-bold text-gray-900">{recipe.productName}</div>
                                                    <div className="text-xs text-gray-400 font-medium">{recipe.categoryName}</div>
                                                </td>
                                                <td className="px-6 py-4 font-medium text-gray-600">
                                                    {recipe.variantName === "Base Recipe" ? (
                                                        <span className="text-xs italic text-gray-400">Base Recipe</span>
                                                    ) : (
                                                        <span className="px-2 py-1 bg-gray-100 rounded text-xs text-gray-600">{recipe.variantName}</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="text-sm font-bold text-bbc-primary">{recipe.ingredientCount} items</span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className="text-sm font-bold text-gray-900">Rp {recipe.cogs.toLocaleString("id-ID")}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button 
                                                            onClick={() => toggleExpand(expandedKey)}
                                                            className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors"
                                                            title="View details"
                                                        >
                                                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                        </button>
                                                        <button 
                                                            onClick={() => editRecipe(recipe)}
                                                            className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors"
                                                            title="Edit"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button 
                                                            onClick={() => deleteRecipe(recipe.productId, recipe.variantId)}
                                                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors"
                                                            title="Delete"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            {isExpanded && (
                                                <tr className="bg-gray-50/50">
                                                    <td colSpan={5} className="px-8 py-4 border-t border-gray-100">
                                                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                                                            {recipe.ingredients.map((ing, idx) => (
                                                                <div key={idx} className="bg-white p-2 rounded border border-gray-100 shadow-sm">
                                                                    <div className="text-[10px] uppercase font-bold text-gray-400">{ing.name}</div>
                                                                    <div className="text-sm font-bold text-gray-700">{ing.quantity} {ing.unit}</div>
                                                                    {ing.cost > 0 && <div className="text-[10px] text-green-600 font-semibold">Rp {ing.cost.toLocaleString("id-ID")}</div>}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
