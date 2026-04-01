"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { X, ArrowUp, ArrowDown } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export interface ProductFormData {
    id?: string;
    name: string;
    description: string;
    categoryId: string;
    category?: any;
    basePrice: number;
    gojekPrice: number;
    grabPrice: number;
    imageUrl: string;
    hasModifiers: boolean;
    modifierIds?: string[];
    variants?: { id?: string; name: string; price: number; gojekPrice?: number | null; grabPrice?: number | null; sortOrder?: number }[];
    baristaEnabled?: boolean;
    baristaPrice?: number;
}

interface ProductFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSaved: () => void;
    initialData?: ProductFormData | null;
}

export default function ProductFormModal({ isOpen, onClose, onSaved, initialData }: ProductFormModalProps) {
    const [formData, setFormData] = useState<ProductFormData>({
        name: "",
        description: "",
        categoryId: "",
        basePrice: 0,
        gojekPrice: 0,
        grabPrice: 0,
        imageUrl: "",
        hasModifiers: false,
        modifierIds: [],
        variants: [],
    });
    const [categories, setCategories] = useState<any[]>([]);
    const [modifiers, setModifiers] = useState<any[]>([]);

    const [loading, setLoading] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [fetchingCogs, setFetchingCogs] = useState(false);
    const { showAlert } = useAlert();

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [resCat, resMod] = await Promise.all([
                    fetch("/api/categories"),
                    fetch("/api/modifiers")
                ]);
                if (resCat.ok) setCategories(await resCat.json());
                if (resMod.ok) setModifiers(await resMod.json());
            } catch (error) {
                console.error("Failed to fetch data");
            }
        };
        fetchData();
    }, []);

       useEffect(() => {
        if (initialData) {
            let parsedIds = [];
            try {
                if (typeof (initialData as any).modifierIds === "string") {
                    parsedIds = JSON.parse((initialData as any).modifierIds);
                } else if (Array.isArray((initialData as any).modifierIds)) {
                    parsedIds = (initialData as any).modifierIds;
                }
            } catch(e) {}
            let parsedVariants = [];
            try {
                if (Array.isArray((initialData as any).variants)) {
                    parsedVariants = (initialData as any).variants;
                }
            } catch(e) {}
            setFormData({ ...initialData, description: initialData.description || "", modifierIds: parsedIds, variants: parsedVariants });
        } else {
            setFormData({ name: "", description: "", categoryId: "", basePrice: 0, gojekPrice: 0, grabPrice: 0, imageUrl: "", hasModifiers: false, modifierIds: [], variants: [], baristaEnabled: false, baristaPrice: 0 });
        }
    }, [initialData, isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        if (type === "checkbox") {
            const checked = (e.target as HTMLInputElement).checked;
            setFormData(prev => ({ ...prev, [name]: checked }));
        } else {
            setFormData(prev => ({
                ...prev,
                [name]: ["basePrice", "gojekPrice", "grabPrice", "baristaPrice"].includes(name) ? Number(value) : value,
            }));
        }
    };

    const handleFetchCogs = async () => {
        if (!formData.id) return;
        setFetchingCogs(true);
        try {
            const res = await fetch(`/api/products/${formData.id}/cogs`);
            if (res.ok) {
                const { cogs } = await res.json();
                setFormData(prev => ({ ...prev, baristaPrice: cogs }));
            }
        } finally {
            setFetchingCogs(false);
        }
    };

    
    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploadingImage(true);
        const uploadData = new FormData();
        uploadData.append("file", file);

        try {
            const res = await fetch("/api/upload", {
                method: "POST",
                body: uploadData,
            });

            if (!res.ok) throw new Error("Upload failed");

            const data = await res.json();
            setFormData(prev => ({ ...prev, imageUrl: data.url }));
        } catch (error) {
            console.error(error);
            showAlert("Error uploading image", { type: "error", title: "Upload Failed" });
        } finally {
            setUploadingImage(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const url = formData.id ? `/api/products/${formData.id}` : "/api/products";
            const method = formData.id ? "PUT" : "POST";

            let finalData = { ...formData };
            if (finalData.variants) {
                finalData.variants = finalData.variants.filter(v => v.name.trim() !== '' && v.price > 0);
            }

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(finalData),
            });

            if (!res.ok) throw new Error("Failed to save product");

            onSaved();
            onClose();
        } catch (error) {
            console.error(error);
            showAlert("Error saving product", { type: "error", title: "Save Failed" });
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white bg-texture-light rounded-xl shadow-lg border border-gray-300 w-full max-w-4xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
                <div className="flex justify-between items-center mb-6 border-b border-gray-200 pb-4">
                    <h2 className="font-open-sauce font-bold text-xl text-bbc-primary">
                        {formData.id ? "Edit Product" : "Add New Product"}
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto pr-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Left Column */}
                        <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Product Name</label>
                        <input required type="text" name="name" value={formData.name} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Description (Optional)</label>
                        <textarea name="description" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary resize-none" />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Category</label>
                        <select required name="categoryId" value={formData.categoryId || formData.category?.id || ""} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary bg-white">
                            <option value="">— Select Category —</option>
                            {categories.map((c: any) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-3">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Base Price (Rp)</label>
                            <input required type="number" name="basePrice" value={formData.basePrice || ""} onChange={handleChange} min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                        </div>
                        <div className="grid grid-cols-2 gap-4 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1 text-orange-600">Gojek Price (Rp)</label>
                                <input type="number" name="gojekPrice" value={formData.gojekPrice || ""} onChange={handleChange} min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1 text-green-700">Grab Price (Rp)</label>
                                <input type="number" name="grabPrice" value={formData.grabPrice || ""} onChange={handleChange} min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600" />
                            </div>
                        </div>
                    </div>

                    {/* Barista Price */}
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                name="baristaEnabled"
                                checked={formData.baristaEnabled ?? false}
                                onChange={handleChange}
                                className="w-4 h-4 accent-amber-600"
                            />
                            <span className="text-sm font-semibold text-amber-800">Aktifkan Harga Barista</span>
                        </label>
                        {formData.baristaEnabled && (
                            <div className="flex gap-2 items-end">
                                <div className="flex-1">
                                    <label className="block text-xs font-semibold text-amber-700 mb-1">Harga Barista (Rp)</label>
                                    <input
                                        type="number"
                                        name="baristaPrice"
                                        min="0"
                                        value={formData.baristaPrice ?? 0}
                                        onChange={handleChange}
                                        className="w-full border border-amber-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white"
                                    />
                                </div>
                                {formData.id && (
                                    <button
                                        type="button"
                                        onClick={handleFetchCogs}
                                        disabled={fetchingCogs}
                                        className="px-3 py-2 text-xs font-semibold text-amber-700 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg disabled:opacity-50 whitespace-nowrap"
                                    >
                                        {fetchingCogs ? "..." : "= COGS"}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                        </div>
                        {/* Right Column */}
                        <div className="space-y-5">
                                       <div className="flex flex-col gap-2 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                        <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider mb-2 border-b border-gray-200 pb-2">Modifier Settings</h3>
                        <label htmlFor="hasModifiers" className="flex items-center gap-3 cursor-pointer select-none">
                            <div className="relative flex items-center justify-center shrink-0">
                                <input
                                    type="checkbox"
                                    id="hasModifiers"
                                    name="hasModifiers"
                                    checked={formData.hasModifiers}
                                    onChange={handleChange}
                                    className="sr-only peer"
                                />
                                <div className="w-5 h-5 rounded border-2 border-gray-300 peer-checked:bg-bbc-primary peer-checked:border-bbc-primary flex items-center justify-center transition-all">
                                    {formData.hasModifiers && (
                                        <svg viewBox="0 0 12 12" className="w-3 h-3 text-white" fill="none">
                                            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                    )}
                                </div>
                            </div>
                            <span className="text-sm font-semibold text-gray-700">Require Modifiers</span>
                        </label>
                        {formData.hasModifiers && (
                            <div className="pl-2 flex flex-col gap-2 mt-2 border-t border-gray-200 pt-3">
                                <p className="text-xs text-gray-500 font-medium mb-1">Select applicable modifiers:</p>
                                <div className="grid grid-cols-2 gap-2">
                                    {modifiers.map(mod => {
                                        const isChecked = formData.modifierIds?.includes(mod.id) || false;
                                        return (
                                            <label key={mod.id} className={`flex items-center gap-2.5 cursor-pointer p-2.5 rounded-lg border transition-all select-none ${isChecked ? 'border-bbc-primary bg-bbc-primary/5' : 'border-gray-200 bg-white hover:border-bbc-primary/30'}`}>
                                                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${isChecked ? 'bg-bbc-primary border-bbc-primary' : 'border-gray-300'}`}>
                                                    {isChecked && (
                                                        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-white" fill="none">
                                                            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                                                        </svg>
                                                    )}
                                                </div>
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={(e) => {
                                                        const checked = e.target.checked;
                                                        let currentIds = formData.modifierIds || [];
                                                        if (checked) currentIds = [...currentIds, mod.id];
                                                        else currentIds = currentIds.filter(id => id !== mod.id);
                                                        setFormData(prev => ({ ...prev, modifierIds: currentIds }));
                                                    }}
                                                    className="sr-only"
                                                />
                                                <span className={`text-sm font-semibold ${isChecked ? 'text-bbc-primary' : 'text-gray-700'}`}>{mod.name}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>


                    {/* VARIANTS SECTION */}
                    <div className="flex flex-col gap-3 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                        <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider border-b border-gray-200 pb-2">Product Variants</h3>
                        <div className="flex items-center justify-between">
                            <label className="block text-xs text-gray-500 font-medium">Define size/flavor variants with individual pricing</label>
                            <button 
                                type="button" 
                                onClick={() => setFormData(prev => ({ 
                                    ...prev, 
                                    variants: [...(prev.variants || []), { name: '', price: 0 }] 
                                }))}
                                className="text-xs font-semibold text-bbc-primary hover:text-bbc-primary/80"
                            >
                                + Add Variant
                            </button>
                        </div>
                        
                        {(formData.variants || []).map((variant, index) => (
                            <div key={index} className="flex flex-col gap-2 mb-3 border-b border-gray-200 pb-3 relative bg-white p-3 rounded-lg border border-gray-100 shadow-sm">
                                <div className="absolute right-2 top-2 flex flex-col gap-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (index === 0) return;
                                            const newV = [...(formData.variants || [])];
                                            const temp = newV[index - 1];
                                            newV[index - 1] = newV[index];
                                            newV[index] = temp;
                                            setFormData(prev => ({...prev, variants: newV}));
                                        }}
                                        disabled={index === 0}
                                        className="p-1 rounded bg-gray-100 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
                                    >
                                        <ArrowUp className="w-3 h-3 text-gray-600" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (index === (formData.variants?.length || 0) - 1) return;
                                            const newV = [...(formData.variants || [])];
                                            const temp = newV[index + 1];
                                            newV[index + 1] = newV[index];
                                            newV[index] = temp;
                                            setFormData(prev => ({...prev, variants: newV}));
                                        }}
                                        disabled={index === (formData.variants?.length || 0) - 1}
                                        className="p-1 rounded bg-gray-100 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
                                    >
                                        <ArrowDown className="w-3 h-3 text-gray-600" />
                                    </button>
                                </div>

                                <div className="grid grid-cols-12 gap-2 pr-8 items-end">
                                    <div className="col-span-6">
                                        <label className="text-xs text-gray-500">Variant Name</label>
                                        <input 
                                            type="text" placeholder="e.g. Large" 
                                            value={variant.name} 
                                            required
                                            onChange={(e) => {
                                                const newV = [...(formData.variants || [])];
                                                newV[index].name = e.target.value;
                                                setFormData(prev => ({...prev, variants: newV}));
                                            }}
                                            className="w-full border border-gray-300 rounded-lg px-2 py-1 text-sm focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary focus:outline-none" 
                                        />
                                    </div>
                                    <div className="col-span-6">
                                        <label className="text-xs text-gray-500">Price (Rp)</label>
                                        <input 
                                            type="number" min="0" placeholder="e.g. 20000" 
                                            value={variant.price === 0 ? '' : variant.price}
                                            required 
                                            onChange={(e) => {
                                                const newV = [...(formData.variants || [])];
                                                newV[index].price = Number(e.target.value);
                                                setFormData(prev => ({...prev, variants: newV}));
                                            }}
                                            className="w-full border border-gray-300 rounded-lg px-2 py-1 text-sm focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary focus:outline-none" 
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2 mt-1 border-t border-gray-100 pt-2 pr-8">
                                    <div>
                                        <label className="text-xs text-orange-500 flex justify-between">Gojek Price 
                                            <span className="text-gray-400 text-[10px] italic">Auto: +20%</span>
                                        </label>
                                        <input 
                                            type="number" min="0" placeholder={`${(variant.price * 1.2)}`} 
                                            value={variant.gojekPrice || ''}
                                            onChange={(e) => {
                                                const newV = [...(formData.variants || [])];
                                                newV[index].gojekPrice = e.target.value ? Number(e.target.value) : undefined;
                                                setFormData(prev => ({...prev, variants: newV}));
                                            }}
                                            className="w-full border border-gray-300 rounded-lg px-2 py-1 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 ring-0 focus:outline-none" 
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs text-green-600 flex justify-between">Grab Price
                                             <span className="text-gray-400 text-[10px] italic">Auto: +20%</span>
                                        </label>
                                        <input 
                                            type="number" min="0" placeholder={`${(variant.price * 1.2)}`} 
                                            value={variant.grabPrice || ''}
                                            onChange={(e) => {
                                                const newV = [...(formData.variants || [])];
                                                newV[index].grabPrice = e.target.value ? Number(e.target.value) : undefined;
                                                setFormData(prev => ({...prev, variants: newV}));
                                            }}
                                            className="w-full border border-gray-300 rounded-lg px-2 py-1 text-sm focus:border-green-600 focus:ring-1 focus:ring-green-600 ring-0 focus:outline-none" 
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-end pr-8">
                                     <button
                                        type="button"
                                        onClick={() => {
                                            const newV = [...(formData.variants || [])];
                                            newV.splice(index, 1);
                                            setFormData(prev => ({...prev, variants: newV}));
                                        }}
                                        className="text-red-500 text-[11px] font-medium py-1 hover:underline"
                                    >
                                        Remove Variant
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Product Image (Optional)</label>
                        <div className="flex items-center gap-4">
                            {formData.imageUrl && (
                                <Image src={formData.imageUrl} alt="Preview" width={64} height={64} className="object-cover rounded-lg border border-gray-200" />
                            )}
                            <div className="flex-1">
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleImageUpload}
                                    className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-bbc-primary/10 file:text-bbc-primary hover:file:bg-bbc-primary/20 transition-all cursor-pointer"
                                    disabled={uploadingImage}
                                />
                                {uploadingImage && <p className="text-xs text-bbc-primary mt-1">Uploading...</p>}
                            </div>
                        </div>
                    </div>

                    </div>
                    </div>
                    <div className="pt-4 flex justify-end gap-3 border-t border-gray-200 mt-6">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg font-bold shadow-sm hover:bg-gray-50 active:scale-95 transition-all duration-150">
                            Cancel
                        </button>
                        <button type="submit" disabled={loading} className="px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50">
                            {loading ? "Saving..." : "Save Product"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
