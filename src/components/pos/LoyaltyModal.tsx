"use client";

import { useState } from "react";
import { X, Search, UserCheck } from "lucide-react";

export type Member = {
    id: string;
    name: string;
    phone: string;
    cupCount: number;
};

type Props = {
    isOpen: boolean;
    onClose: () => void;
    onApplyMember: (member: Member) => void;
};

export default function LoyaltyModal({ isOpen, onClose, onApplyMember }: Props) {
    const [phone, setPhone] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    if (!isOpen) return null;

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!phone) return;

        setIsLoading(true);
        setError("");

        try {
            const res = await fetch(`/api/members/search?phone=${encodeURIComponent(phone)}`);
            if (res.ok) {
                const member = await res.json();
                onApplyMember(member);
                onClose();
            } else if (res.status === 404) {
                setError("Member not found. Please register them in the Backoffice.");
            } else {
                setError("An error occurred during search.");
            }
        } catch (error) {
            setError("Network error. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <h2 className="text-lg font-bold font-open-sauce text-gray-900 flex items-center gap-2">
                        <UserCheck className="w-5 h-5 text-bbc-primary" />
                        Smart Loyalty
                    </h2>
                    <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-500">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6">
                    <p className="text-gray-600 mb-4 font-medium text-sm">
                        Enter member&apos;s phone number to link this transaction and check for possible rewards.
                    </p>

                    <form onSubmit={handleSearch} className="space-y-4">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Phone Number</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Search className="h-5 w-5 text-gray-400" />
                                </div>
                                <input
                                    type="tel"
                                    required
                                    placeholder="081234..."
                                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-bbc-primary focus:border-bbc-primary outline-none transition-all font-medium"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    autoFocus
                                />
                            </div>
                        </div>

                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm font-medium rounded-lg border border-red-100">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading || !phone}
                            className="w-full py-3 bg-bbc-primary text-white rounded-lg font-bold shadow-md hover:bg-bbc-primary/90 flex justify-center items-center transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isLoading ? (
                                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                            ) : (
                                "Search Member"
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
