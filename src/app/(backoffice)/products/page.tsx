"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Plus, Edit2, Trash2, Box } from "lucide-react";
import ProductFormModal, { ProductFormData } from "@/components/ProductFormModal";
import { useAlert } from "@/components/ui/AlertContext";

export default function ProductsPage() {
    const [products, setProducts] = useState<ProductFormData[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<ProductFormData | null>(null);
    const { showAlert, showConfirm } = useAlert();

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/products");
            if (!res.ok) throw new Error("Failed to fetch products");
            const data = await res.json();
            setProducts(data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    const handleEdit = (product: ProductFormData) => {
        setSelectedProduct(product);
        setIsModalOpen(true);
    };

    const handleDelete = async (id: string | undefined) => {
        if (!id) return;
        const confirmed = await showConfirm("Are you sure you want to delete this product?", { destructive: true });
        if (!confirmed) return;
        try {
            const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
            if (!res.ok) throw new Error("Failed to delete product");
            fetchProducts();
        } catch (error) {
            console.error(error);
            showAlert("Error deleting product", { type: "error" });
        }
    };

    const handleAddNew = () => {
        setSelectedProduct(null);
        setIsModalOpen(true);
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Products</h1>
                    <p className="text-gray-600 mt-1">Manage categories, prices, and Ojol markups.</p>
                </div>
                <button
                    onClick={handleAddNew}
                    className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150"
                >
                    <Plus className="w-5 h-5" />
                    Add Product
                </button>
            </div>

            <div className="bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-white/50 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-gray-500 font-medium">Loading products...</div>
                ) : products.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <Box className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">No products found</p>
                        <p className="text-sm mt-1">Click &quot;Add Product&quot; to create your first item.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-white/60 border-b border-gray-200/60 text-sm text-gray-600">
                                    <th className="px-6 py-4 font-semibold">Image</th>
                                    <th className="px-6 py-4 font-semibold">Name</th>
                                    <th className="px-6 py-4 font-semibold">Category</th>
                                    <th className="px-6 py-4 font-semibold text-right">Base Price</th>
                                    <th className="px-6 py-4 font-semibold text-right">Grab Markup</th>
                                    <th className="px-6 py-4 font-semibold text-right">Ojol Price</th>
                                    <th className="px-6 py-4 text-center font-semibold text-gray-400">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200/50">
                                {products.map((p) => {
                                    const ojolPrice = p.basePrice + (p.basePrice * (p.grabMarkup / 100));
                                    return (
                                        <tr key={p.id} className="hover:bg-white/60 transition-colors">
                                            <td className="px-6 py-4">
                                                {p.imageUrl ? (
                                                    <div className="w-10 h-10 rounded-md bg-white border border-gray-200 overflow-hidden flex items-center justify-center">
                                                        <Image src={p.imageUrl} alt={p.name} width={40} height={40} className="w-full h-full object-cover" />
                                                    </div>
                                                ) : (
                                                    <div className="w-10 h-10 rounded-md bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400">
                                                        <Box className="w-5 h-5 opacity-50" />
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 font-medium text-gray-900">{p.name}</td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col items-start gap-1">
                                                    <span className="px-3 py-1 bg-bbc-secondary text-gray-800 text-xs font-bold rounded-full">
                                                        {p.category}
                                                    </span>
                                                    {p.hasModifiers && (
                                                        <span className="px-2 py-0.5 bg-bbc-primary/10 text-bbc-primary text-[10px] font-bold rounded shadow-sm border border-bbc-primary/20">
                                                            + Modifiers
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right font-medium">Rp {p.basePrice.toLocaleString("id-ID")}</td>
                                            <td className="px-6 py-4 text-right text-gray-500">{p.grabMarkup}%</td>
                                            <td className="px-6 py-4 text-right font-bold text-bbc-primary">Rp {ojolPrice.toLocaleString("id-ID")}</td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button onClick={() => handleEdit(p)} className="p-2 text-gray-400 hover:text-bbc-primary transition-colors hover:bg-white rounded-lg shadow-sm border border-transparent hover:border-gray-200">
                                                        <Edit2 className="w-4 h-4" />
                                                    </button>
                                                    <button onClick={() => handleDelete(p.id)} className="p-2 text-gray-400 hover:text-red-500 transition-colors hover:bg-white rounded-lg shadow-sm border border-transparent hover:border-gray-200">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <ProductFormModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                initialData={selectedProduct}
                onSaved={() => fetchProducts()}
            />
        </div>
    );
}
