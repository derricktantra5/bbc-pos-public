"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Settings, Save, Eye, Edit2, ChevronDown, ChevronUp } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

interface InventoryItem {
    id: string;
    name: string;
    unit: string;
    type: string;
}

interface RecipeRow {
    inputItemId: string;
    quantityNeeded: number;
}

interface AllRecipeRow {
    id: string;
    outputItemId: string;
    outputItemName: string;
    outputItemUnit: string;
    baseOutputQuantity: number;
    ingredientCount: number;
    ingredients: {
        id: string;
        name: string;
        quantity: number;
        unit: string;
    }[];
}

export default function BatchRecipesPage() {
    const [ingredientsList, setIngredientsList] = useState<InventoryItem[]>([]);
    const [semiFinishedList, setSemiFinishedList] = useState<InventoryItem[]>([]);
    
    const [selectedOutputId, setSelectedOutputId] = useState<string>("");
    const [baseOutput, setBaseOutput] = useState<number>(1);
    const [rows, setRows] = useState<RecipeRow[]>([]);
    
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [allRecipes, setAllRecipes] = useState<AllRecipeRow[]>([]);
    const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
    const { showAlert, showConfirm } = useAlert();

    const fetchAllData = async () => {
        try {
            const [invRes, recRes] = await Promise.all([
                fetch("/api/inventory"),
                fetch("/api/inventory/batch-recipes")
            ]);
            
            const [iData, rData] = await Promise.all([
                invRes.json(),
                recRes.json()
            ]);

            // Inputs can be any type — SEMI_FINISHED allowed for multi-stage production (syrup → concentrate)
            setIngredientsList(iData);
            // Output targets are only SEMI_FINISHED items
            setSemiFinishedList(iData.filter((i: InventoryItem) => i.type === "SEMI_FINISHED"));
            
            setAllRecipes(rData);
        } catch (error) {
            console.error("Error fetching recipes page data:", error);
        }
    };

    useEffect(() => {
        fetchAllData();
    }, []);

    const loadRecipe = async (outputId: string) => {
        if (!outputId) { setRows([]); setBaseOutput(1); return; }
        setLoading(true);
        try {
            const res = await fetch(`/api/inventory/batch-recipes/${outputId}`);
            const data = await res.json();
            if (data) {
                setBaseOutput(data.baseOutputQuantity);
                setRows(data.items.map((d: any) => ({ inputItemId: d.inputItemId, quantityNeeded: d.quantityNeeded })));
            } else {
                setRows([]);
                setBaseOutput(1);
            }
        } catch { setRows([]); setBaseOutput(1); } finally { setLoading(false); }
    };

    const handleOutputChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const id = e.target.value;
        setSelectedOutputId(id);
        setRows([]);
        if (id) loadRecipe(id);
    };

    const addRow = () => {
        setRows(prev => [...prev, { inputItemId: "", quantityNeeded: 0 }]);
    };

    const updateRow = (index: number, field: keyof RecipeRow, value: string | number) => {
        setRows(prev => prev.map((row, i) => i === index ? { ...row, [field]: value } : row));
    };

    const removeRow = (index: number) => {
        setRows(prev => prev.filter((_, i) => i !== index));
    };

    const saveRecipe = async () => {
        if (!selectedOutputId || baseOutput <= 0) {
            showAlert("Please select an output item and specify base quantity > 0", { type: "warning" });
            return;
        }
        const validRows = rows.filter(r => r.inputItemId && r.quantityNeeded > 0);
        if (validRows.length === 0) {
            showAlert("Add at least one raw ingredient", { type: "warning" });
            return;
        }
        setSaving(true);
        try {
            const res = await fetch(`/api/inventory/batch-recipes/${selectedOutputId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ baseOutputQuantity: baseOutput, ingredients: validRows }),
            });
            if (!res.ok) throw new Error("Failed to save formula");
            showAlert("Batch Recipe saved successfully!", { type: "success" });
            await fetchAllData(); // Refresh table
        } catch (error) {
             showAlert("Error saving recipe", { type: "error" });
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteRecipe = async (outputItemId: string) => {
        const conf = await showConfirm("Are you sure you want to delete this batch recipe formula?");
        if (!conf) return;

        try {
            const res = await fetch(`/api/inventory/batch-recipes/${outputItemId}`, { method: "DELETE" });
            if (!res.ok) throw new Error("Failed");
            showAlert("Recipe deleted successfully", { type: "success" });
            
            if (selectedOutputId === outputItemId) {
                setSelectedOutputId("");
                setRows([]);
            }
            fetchAllData();
        } catch (e) {
            showAlert("Error deleting recipe", { type: "error" });
        }
    };

    const toggleRow = (id: string) => {
        setExpandedRows(prev => {
            const newSet = new Set(prev);
            if (newSet.has(id)) newSet.delete(id);
            else newSet.add(id);
            return newSet;
        });
    };

    const handleEditClick = (outputItemId: string) => {
        setSelectedOutputId(outputItemId);
        loadRecipe(outputItemId);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-8">
            <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-bbc-primary/10 rounded-2xl flex items-center justify-center">
                    <Settings className="w-6 h-6 text-bbc-primary" />
                </div>
                <div>
                    <h1 className="text-2xl font-black text-gray-900">Batch Recipes (BOM)</h1>
                    <p className="text-gray-500 font-medium">Define formulas for creating semi-finished/finished goods</p>
                </div>
            </div>

            {/* RECIPE BUILDER CARD */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-6 py-5 border-b border-gray-100 bg-gray-50/50">
                    <h2 className="font-bold text-gray-800 text-lg">Formula Builder</h2>
                </div>
                
                <div className="p-6 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 bg-bbc-primary/5 rounded-xl border border-bbc-primary/10">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Target Output (Semi-Finished)</label>
                            <select 
                                value={selectedOutputId} 
                                onChange={handleOutputChange}
                                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-bbc-primary/20 appearance-none font-medium"
                            >
                                <option value="">-- Select Target Output --</option>
                                {semiFinishedList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Base Output Quantity</label>
                            <div className="flex gap-2 relative">
                                <input 
                                    type="number" min="0.1" step="0.1" 
                                    value={baseOutput} 
                                    onChange={(e) => setBaseOutput(Number(e.target.value))}
                                    className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-bbc-primary/20 font-medium"
                                />
                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold bg-white pl-2">
                                    {selectedOutputId ? semiFinishedList.find(i => i.id === selectedOutputId)?.unit : "Unit"}
                                </span>
                            </div>
                        </div>
                    </div>

                    {selectedOutputId && (
                        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                            <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                                <h3 className="font-bold text-gray-800">Required Ingredients</h3>
                                <div className="text-xs font-bold text-gray-400 bg-gray-100 px-3 py-1 rounded-full">
                                    {rows.length} {rows.length === 1 ? 'Item' : 'Items'}
                                </div>
                            </div>
                            
                            <div className="space-y-3">
                                {rows.map((row, index) => (
                                    <div key={index} className="flex gap-3 items-start group">
                                        <div className="flex-1">
                                            <select 
                                                value={row.inputItemId} 
                                                onChange={(e) => updateRow(index, "inputItemId", e.target.value)}
                                                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary font-medium"
                                            >
                                                <option value="">-- Select Material --</option>
                                                {ingredientsList.map(i => (
                                                    <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="w-1/3 relative">
                                            <input 
                                                type="number" min="0" step="0.1" 
                                                value={row.quantityNeeded || ""} 
                                                onChange={(e) => updateRow(index, "quantityNeeded", parseFloat(e.target.value) || 0)}
                                                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary font-medium"
                                                placeholder="Qty"
                                            />
                                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium bg-white pl-2">
                                                {row.inputItemId ? ingredientsList.find(i => i.id === row.inputItemId)?.unit : ""}
                                            </span>
                                        </div>
                                        <button 
                                            onClick={() => removeRow(index)} 
                                            className="p-3.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl border border-transparent hover:border-red-100 transition-all opacity-50 group-hover:opacity-100"
                                        >
                                            <Trash2 className="w-5 h-5" />
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <button onClick={addRow} className="w-full py-4 border-2 border-dashed border-gray-200 text-gray-500 hover:border-bbc-primary hover:text-bbc-primary hover:bg-blue-50/50 rounded-xl flex justify-center items-center gap-2 transition-all font-bold">
                                <Plus className="w-5 h-5" /> Add Material Option
                            </button>

                            <div className="pt-6 border-t flex justify-end">
                                <button 
                                    onClick={saveRecipe} 
                                    disabled={saving || rows.length === 0}
                                    className="px-8 py-3.5 bg-bbc-primary text-white rounded-xl font-bold hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:hover:translate-y-0 flex items-center gap-2"
                                >
                                    <Save className="w-5 h-5" />
                                    {saving ? "Saving..." : "Save Batch Formula"}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ALL RECIPES TABLE */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-6 py-5 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                    <h2 className="font-bold text-gray-800 text-lg">Saved Formulas</h2>
                    <span className="text-sm font-bold text-bbc-primary bg-bbc-primary/10 px-3 py-1 rounded-full">{allRecipes.length} Total</span>
                </div>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                                <th className="px-6 py-4 font-bold">Output Item</th>
                                <th className="px-6 py-4 font-bold text-center">Base Qty</th>
                                <th className="px-6 py-4 font-bold text-center">Ingredients Built</th>
                                <th className="px-6 py-4 font-bold text-right" style={{width: '120px'}}>Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {allRecipes.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-6 py-12 text-center text-gray-400">
                                        <div className="flex flex-col items-center justify-center">
                                            <Settings className="w-12 h-12 mb-3 text-gray-200" />
                                            <p className="font-medium">No formulas saved yet</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                allRecipes.map((recipe) => (
                                    <React.Fragment key={recipe.id}>
                                        <tr className={`hover:bg-gray-50/50 transition-colors ${expandedRows.has(recipe.id) ? 'bg-blue-50/30' : ''}`}>
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-gray-900">{recipe.outputItemName}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-center font-bold text-bbc-primary bg-bbc-primary/5 px-2 py-1 rounded-lg inline-block w-full">
                                                    {recipe.baseOutputQuantity} {recipe.outputItemUnit}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="inline-flex items-center gap-2 justify-center w-full">
                                                    <span className="font-bold text-gray-700 bg-gray-100 w-8 h-8 rounded-full flex justify-center items-center">
                                                        {recipe.ingredientCount}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button 
                                                        onClick={() => toggleRow(recipe.id)}
                                                        className={`p-2 rounded-lg transition-colors ${expandedRows.has(recipe.id) ? 'bg-blue-100 text-bbc-primary' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                                        title="View Details"
                                                    >
                                                        {expandedRows.has(recipe.id) ? <ChevronUp className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}
                                                    </button>
                                                    <button 
                                                        onClick={() => handleEditClick(recipe.outputItemId)}
                                                        className="p-2 bg-gray-100 text-gray-600 hover:bg-bbc-primary hover:text-white rounded-lg transition-colors"
                                                        title="Edit"
                                                    >
                                                        <Edit2 className="w-4 h-4" />
                                                    </button>
                                                    <button 
                                                        onClick={() => handleDeleteRecipe(recipe.outputItemId)}
                                                        className="p-2 bg-gray-100 text-red-500 hover:bg-red-500 hover:text-white rounded-lg transition-colors"
                                                        title="Delete"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        
                                        {expandedRows.has(recipe.id) && (
                                            <tr className="bg-gray-50/80 border-b-2 border-blue-100">
                                                <td colSpan={4} className="px-8 py-5">
                                                    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                                                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 border-b pb-2">Formula Details</h4>
                                                        <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                                            {recipe.ingredients.map((ing, idx) => (
                                                                <li key={idx} className="flex justify-between items-center bg-gray-50/50 p-2.5 rounded-lg border border-gray-100">
                                                                    <span className="font-medium text-gray-700">{ing.name}</span>
                                                                    <span className="font-bold text-gray-900 bg-white px-2 py-1 rounded shadow-sm text-sm border border-gray-100">
                                                                        {ing.quantity} {ing.unit}
                                                                    </span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
