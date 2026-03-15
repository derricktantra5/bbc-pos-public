"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import Image from "next/image";
import { Plus, Edit2, Trash2, Box , Search, Download } from "lucide-react";
import ProductFormModal, { ProductFormData } from "@/components/ProductFormModal";
import { useAlert } from "@/components/ui/AlertContext";

export default function ProductsPage() {
    const [products, setProducts] = useState<ProductFormData[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    
    const filteredData = products.filter((item: any) => {
        let matchDate = true;
        if (startDate && endDate) {
            const itemDate = new Date(item.createdAt || new Date());
            matchDate = itemDate >= new Date(startDate) && itemDate <= new Date(endDate + 'T23:59:59');
        }
        let matchStatus = true;
        if (statusFilter === "ACTIVE") matchStatus = item.basePrice > 0;
        if (statusFilter === "INACTIVE") matchStatus = item.basePrice <= 0;
        
        return matchDate && matchStatus && Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        );
    });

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

    const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (event) => {
            const text = event.target?.result as string;
            const lines = text.split('\n');
            if (lines.length < 2) return;
            let successCount = 0;
            setLoading(true);
            for (let i = 1; i < lines.length; i++) {
                if (!lines[i].trim()) continue;
                const cols = lines[i].split(',');
                const data = {
                    name: cols[0]?.trim(),
                    description: cols[1]?.trim() || "",
                    basePrice: Number(cols[2] || 0),
                    gojekPrice: Number(cols[3] || 0),
                    grabPrice: Number(cols[4] || 0),
                    hasModifiers: false
                };
                try {
                    await fetch("/api/products", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(data)
                    });
                    successCount++;
                } catch(e) {}
            }
            showAlert(`Imported ${successCount} products successfully`, { type: 'success' });
            fetchProducts();
        };
        reader.readAsText(file);
    };

    const handleExportOjol = () => {
        const headers = ["Product Name", "Description", "Base Price", "Gojek Price", "Grab Price"];
        const rows = products.map((p: any) => [
            p.name,
            p.description || "Fresh from BBC",
            p.basePrice,
            p.gojekPrice,
            p.grabPrice
        ]);
        const csvContent = [headers.join(",")].concat(rows.map(r => r.join(","))).join("\n");
        const blob = new Blob([csvContent], { type: "text/csv" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ojol_menu_export.csv";
        a.click();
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

            
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-md p-4 rounded-xl shadow-sm border border-white/50">
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input 
                    type="text" 
                    placeholder="Search..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                />
            </div>
            <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 bg-white"
            >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active Price</option>
                <option value="INACTIVE">Zero Price</option>
            </select>
            <input 
                type="date" 
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none"
            />
            <input 
                type="date" 
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none"
            />
        </div>
        <div className="flex gap-2 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0">
            <label className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg cursor-pointer hover:bg-blue-100 transition-colors whitespace-nowrap">
                <Box className="w-5 h-5" />
                <span className="font-open-sauce font-semibold">Import CSV</span>
                <input type="file" accept=".csv" className="hidden" onChange={handleImportCSV} />
            </label>
            <button onClick={handleExportOjol} className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors whitespace-nowrap">
                <Download className="w-5 h-5" />
                <span className="font-open-sauce font-semibold">Ojol CSV</span>
            </button>
            <button 
                onClick={() => downloadCSV(filteredData, "products_export.csv")}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium whitespace-nowrap"
            >
                <Download className="w-4 h-4" />
                Export CSV
            </button>
        </div>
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
                                    <th className="px-6 py-4 font-semibold text-right">Gojek Price</th>
                                    <th className="px-6 py-4 font-semibold text-right">Grab Price</th>
                                    <th className="px-6 py-4 text-center font-semibold text-gray-400">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200/50">
                                {filteredData.map((p) => {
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
                                            <td className="px-6 py-4 font-medium text-gray-900">
                                                <div className="flex flex-col gap-1">
                                                    <span>{p.name}</span>
                                                    {p.variants && p.variants.length > 0 && (
                                                        <span className="text-xs text-gray-500 font-normal">
                                                            {p.variants.length} Variants ({p.variants.map((v: any) => v.name).join(", ")})
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="px-3 py-1 bg-bbc-secondary text-bbc-primary text-xs font-bold rounded-full border border-gray-200">
                                                        {p.category?.name || "Uncategorized"}
                                                    </span>
                                                    {p.hasModifiers && (
                                                        <span className="px-3 py-1 bg-bbc-primary/10 text-bbc-primary text-xs font-bold rounded-full border border-bbc-primary/20">
                                                            + Modifiers
                                                        </span>
                                                    )}
                                                    {(p.variants?.length ?? 0) > 0 && (
                                                        <span className="px-3 py-1 bg-bbc-primary/10 text-bbc-primary text-xs font-bold rounded-full border border-bbc-primary/20">
                                                            + Variants
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right font-medium">Rp {p.basePrice.toLocaleString("id-ID")}</td>
                                            <td className="px-6 py-4 text-right text-orange-500 font-medium">Rp {(p.gojekPrice || 0).toLocaleString("id-ID")}</td>
                                            <td className="px-6 py-4 text-right font-medium text-green-600">Rp {(p.grabPrice || 0).toLocaleString("id-ID")}</td>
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
