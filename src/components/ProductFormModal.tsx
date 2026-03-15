"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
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
    });
    const [categories, setCategories] = useState<any[]>([]);
    const [modifiers, setModifiers] = useState<any[]>([]);

    const [loading, setLoading] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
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
            setFormData({ ...initialData, description: initialData.description || "", modifierIds: parsedIds });
        } else {
            setFormData({ name: "", description: "", categoryId: "", basePrice: 0, gojekPrice: 0, grabPrice: 0, imageUrl: "", hasModifiers: false, modifierIds: [] });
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
                [name]: ["basePrice", "gojekPrice", "grabPrice"].includes(name) ? Number(value) : value,
            }));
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

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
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
            <div className="bg-white bg-texture-light rounded-xl shadow-lg border border-gray-300 w-full max-w-md p-6">
                <div className="flex justify-between items-center mb-6 border-b border-gray-200 pb-4">
                    <h2 className="font-open-sauce font-bold text-xl text-bbc-primary">
                        {formData.id ? "Edit Product" : "Add New Product"}
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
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

                                       <div className="flex flex-col gap-2 mt-4 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="hasModifiers"
                                name="hasModifiers"
                                checked={formData.hasModifiers}
                                onChange={handleChange}
                                className="w-4 h-4 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary"
                            	/>
                            <label htmlFor="hasModifiers" className="text-sm font-semibold text-gray-700">
                                Require Modifiers
                            </label>
                        </div>
                        {formData.hasModifiers && (
                            <div className="pl-6 flex flex-col gap-2 mt-2 border-t border-gray-200 pt-2">
                                <p className="text-xs text-gray-500 font-medium mb-2">Select applicable modifiers:</p>
                                <div className="grid grid-cols-2 gap-2">
                                    {modifiers.map(mod => (
                                        <label key={mod.id} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer bg-white p-2 rounded border border-gray-100 shadow-sm hover:border-bbc-primary/30 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.modifierIds?.includes(mod.id) || false}
                                                onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    let currentIds = formData.modifierIds || [];
                                                    if (checked) currentIds = [...currentIds, mod.id];
                                                    else currentIds = currentIds.filter(id => id !== mod.id);
                                                    setFormData(prev =>({ ...prev, modifierIds: currentIds }));
                                                }}
                                                className="w-4 h-4 rounded text-bbc-primary focus:ring-bbc-primary"
                                            />
                                            {mod.name}
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Product Image (Optional)</label>
                        <div className="flex items-center gap-4">
                            {formData.imageUrl && (
                                <img src={formData.imageUrl} alt="Preview" className="w-16 h-16 object-cover rounded-lg border border-gray-200" />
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
