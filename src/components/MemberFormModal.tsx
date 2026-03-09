"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

export interface MemberFormData {
    id?: string;
    name: string;
    phone: string;
    cupCount?: number;
}

interface MemberFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSaved: () => void;
    initialData?: MemberFormData | null;
}

export default function MemberFormModal({ isOpen, onClose, onSaved, initialData }: MemberFormModalProps) {
    const [formData, setFormData] = useState<MemberFormData>({
        name: "",
        phone: "",
        cupCount: 0,
    });
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    useEffect(() => {
        if (initialData) {
            setFormData(initialData);
        } else {
            setFormData({ name: "", phone: "", cupCount: 0 });
        }
        setErrorMsg("");
    }, [initialData, isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: name === "cupCount" ? Number(value) : value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrorMsg("");

        try {
            const url = formData.id ? `/api/members/${formData.id}` : "/api/members";
            const method = formData.id ? "PUT" : "POST";

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "Failed to save member");
            }

            onSaved();
            onClose();
        } catch (error: unknown) {
            if (error instanceof Error) {
                console.error(error);
                setErrorMsg(error.message);
            } else {
                setErrorMsg("An unexpected error occurred");
            }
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
                        {formData.id ? "Edit Member" : "Add New Member"}
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {errorMsg && (
                    <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Full Name</label>
                        <input required type="text" name="name" value={formData.name} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Phone Number (Unique)</label>
                        <input required type="text" name="phone" value={formData.phone} onChange={handleChange} placeholder="08xxxxxxxxxx" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                    </div>

                    {formData.id && (
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Cup Count (Loyalty Poin)</label>
                            <input type="number" name="cupCount" value={formData.cupCount || 0} onChange={handleChange} min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary" />
                            <p className="text-xs text-gray-500 mt-1">Manual adjustment for admin correction only.</p>
                        </div>
                    )}

                    <div className="pt-4 flex justify-end gap-3 border-t border-gray-200 mt-6">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg font-bold shadow-sm hover:bg-gray-50 active:scale-95 transition-all duration-150">
                            Cancel
                        </button>
                        <button type="submit" disabled={loading} className="px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50">
                            {loading ? "Saving..." : "Save Member"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
