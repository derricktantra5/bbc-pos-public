"use client";

import { useState } from "react";
import { X, Search, UserCheck, QrCode, History } from "lucide-react";
import dynamic from "next/dynamic";

const QRScannerModal = dynamic(() => import("./QRScannerModal"), { ssr: false });

export type MemberReward = {
    type: string;
    stamp: number;
    label: string;
};

export type Member = {
    id: string;
    name: string;
    phone: string;
    cupCount: number;
    walletBalance?: number;
    availableRewards?: MemberReward[];
};

type Props = {
    isOpen: boolean;
    onClose: () => void;
    onApplyMember: (member: Member) => void;
};

type Tab = "phone" | "qr" | "history";

type TxHistoryItem = {
    id: string;
    invoiceNumber: string;
    createdAt: string;
    totalGross: number;
    paymentMethod: string;
    itemCount: number;
    items: { name: string; qty: number; price: number }[];
};

export default function LoyaltyModal({ isOpen, onClose, onApplyMember }: Props) {
    const [activeTab, setActiveTab] = useState<Tab>("phone");
    const [phone, setPhone] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [showScanner, setShowScanner] = useState(false);
    const [searchResults, setSearchResults] = useState<Member[]>([]);
    const [historyMember, setHistoryMember] = useState<Member | null>(null);
    const [history, setHistory] = useState<TxHistoryItem[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    if (!isOpen) return null;

    const fetchRewards = async (memberPhone: string): Promise<MemberReward[]> => {
        try {
            const res = await fetch(`/api/members/membership?phone=${encodeURIComponent(memberPhone)}`);
            if (res.ok) {
                const data = await res.json();
                return Array.isArray(data.unclaimed) ? data.unclaimed : [];
            }
        } catch (err) {
            console.error("[LoyaltyModal] Failed to fetch rewards:", err);
        }
        return [];
    };

    const fetchHistory = async (memberId: string) => {
        setHistoryLoading(true);
        try {
            const res = await fetch(`/api/pos/members/${memberId}/history?limit=15`);
            if (res.ok) {
                const data = await res.json();
                setHistory(data);
            }
        } catch {
            // silently fail
        } finally {
            setHistoryLoading(false);
        }
    };

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!phone) return;

        setIsLoading(true);
        setError("");
        setSearchResults([]);

        try {
            const res = await fetch(`/api/members/search?q=${encodeURIComponent(phone)}`);
            if (res.ok) {
                const data = await res.json();
                const members: Member[] = Array.isArray(data) ? data : [data];

                if (members.length === 1) {
                    const member = members[0];
                    const rewards = await fetchRewards(member.phone);
                    onApplyMember({ ...member, availableRewards: rewards });
                    onClose();
                } else {
                    setSearchResults(members);
                }
            } else if (res.status === 404) {
                setError("Member not found. Please register them in the Backoffice.");
            } else {
                setError("An error occurred during search.");
            }
        } catch {
            setError("Network error. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectMember = async (member: Member) => {
        const rewards = await fetchRewards(member.phone);
        onApplyMember({ ...member, availableRewards: rewards });
        onClose();
    };

    const handleViewHistory = async (member: Member) => {
        setHistoryMember(member);
        setActiveTab("history");
        fetchHistory(member.id);
    };

    const handleQRFound = async (member: Member) => {
        setShowScanner(false);
        const rewards = await fetchRewards(member.phone);
        onApplyMember({ ...member, availableRewards: rewards });
        onClose();
    };

    const METHOD_LABELS: Record<string, string> = {
        EDC_BCA: "BCA", EDC_MANDIRI: "Mandiri", BARISTA: "Barista",
        GRABFOOD: "Grab", GOFOOD: "Gofood", QRIS: "QRIS", CASH: "Cash",
    };

    return (
        <>
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh]">
                    {/* Header */}
                    <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 flex-shrink-0">
                        <h2 className="text-lg font-bold font-open-sauce text-gray-900 flex items-center gap-2">
                            <UserCheck className="w-5 h-5 text-bbc-primary" />
                            Smart Loyalty
                        </h2>
                        <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-500">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Tabs */}
                    <div className="flex border-b border-gray-100 flex-shrink-0">
                        <button
                            onClick={() => { setActiveTab("phone"); setError(""); }}
                            className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                                activeTab === "phone" ? "text-bbc-primary border-b-2 border-bbc-primary bg-blue-50/30" : "text-gray-500 hover:text-gray-700"
                            }`}
                        >
                            <Search className="w-4 h-4" /> Phone
                        </button>
                        <button
                            onClick={() => { setActiveTab("qr"); setError(""); }}
                            className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                                activeTab === "qr" ? "text-bbc-primary border-b-2 border-bbc-primary bg-blue-50/30" : "text-gray-500 hover:text-gray-700"
                            }`}
                        >
                            <QrCode className="w-4 h-4" /> QR Card
                        </button>
                        {historyMember && (
                            <button
                                onClick={() => setActiveTab("history")}
                                className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                                    activeTab === "history" ? "text-bbc-primary border-b-2 border-bbc-primary bg-blue-50/30" : "text-gray-500 hover:text-gray-700"
                                }`}
                            >
                                <History className="w-4 h-4" /> History
                            </button>
                        )}
                    </div>

                    {/* Tab Content */}
                    <div className="overflow-y-auto flex-1">
                        {activeTab === "phone" && (
                            <div className="p-6">
                                <p className="text-gray-600 mb-4 font-medium text-sm">
                                    Search by phone number or name to link this transaction and check for possible rewards.
                                </p>
                                <form onSubmit={handleSearch} className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1">Phone or Name</label>
                                        <div className="relative">
                                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                <Search className="h-5 w-5 text-gray-400" />
                                            </div>
                                            <input
                                                type="text"
                                                required
                                                placeholder="081234... or member name"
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

                                {searchResults.length > 1 && (
                                    <div className="mt-4 space-y-2">
                                        <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">
                                            {searchResults.length} members found — tap to select
                                        </p>
                                        <div className="max-h-48 overflow-y-auto space-y-2">
                                            {searchResults.map(m => (
                                                <div key={m.id} className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => handleSelectMember(m)}
                                                        className="flex-1 text-left p-3 rounded-lg border border-gray-200 hover:border-bbc-primary hover:bg-bbc-primary/5 transition-all flex items-center gap-3"
                                                    >
                                                        <div className="w-9 h-9 rounded-full bg-bbc-primary/10 flex items-center justify-center text-bbc-primary shrink-0">
                                                            <UserCheck className="w-4 h-4" />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="font-bold text-gray-900 text-sm truncate">{m.name}</p>
                                                            <p className="text-xs text-gray-500">{m.phone} · {m.cupCount} cups</p>
                                                        </div>
                                                    </button>
                                                    <button
                                                        onClick={() => handleViewHistory(m)}
                                                        title="View purchase history"
                                                        className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors"
                                                    >
                                                        <History className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === "qr" && (
                            <div className="p-6">
                                <p className="text-gray-600 mb-4 font-medium text-sm">
                                    Scan the member&apos;s BBC loyalty card QR code to instantly link this transaction.
                                </p>

                                {error && (
                                    <div className="p-3 mb-4 bg-red-50 text-red-600 text-sm font-medium rounded-lg border border-red-100">
                                        {error}
                                    </div>
                                )}

                                <button
                                    onClick={() => { setError(""); setShowScanner(true); }}
                                    className="w-full py-4 bg-bbc-primary text-white rounded-xl font-bold shadow-md hover:bg-bbc-primary/90 flex flex-col items-center justify-center gap-3 transition-all active:scale-95"
                                >
                                    <QrCode className="w-10 h-10" />
                                    <span>Open QR Scanner</span>
                                    <span className="text-xs opacity-70 font-normal">Camera will open to scan</span>
                                </button>
                            </div>
                        )}

                        {activeTab === "history" && historyMember && (
                            <div className="p-4">
                                <div className="flex items-center gap-3 mb-4 p-3 bg-bbc-primary/5 rounded-xl border border-bbc-primary/10">
                                    <div className="w-10 h-10 rounded-full bg-bbc-primary/10 flex items-center justify-center text-bbc-primary">
                                        <UserCheck className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-900">{historyMember.name}</p>
                                        <p className="text-xs text-gray-500">{historyMember.phone} · {historyMember.cupCount} cups</p>
                                    </div>
                                    <button
                                        onClick={() => handleSelectMember(historyMember)}
                                        className="ml-auto px-3 py-1.5 bg-bbc-primary text-white rounded-lg text-xs font-bold"
                                    >
                                        Select
                                    </button>
                                </div>

                                {historyLoading ? (
                                    <div className="flex justify-center py-8">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-bbc-primary"></div>
                                    </div>
                                ) : history.length === 0 ? (
                                    <p className="text-center text-gray-400 py-8 text-sm font-medium">No purchase history found.</p>
                                ) : (
                                    <div className="space-y-3">
                                        {history.map(tx => (
                                            <div key={tx.id} className="border border-gray-100 rounded-xl overflow-hidden">
                                                <div className="flex items-center justify-between px-4 py-3 bg-gray-50">
                                                    <div>
                                                        <p className="text-xs font-mono text-gray-500">{tx.invoiceNumber}</p>
                                                        <p className="text-xs text-gray-400 mt-0.5">{new Date(tx.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="font-bold text-gray-900">Rp {tx.totalGross.toLocaleString("id-ID")}</p>
                                                        <span className="inline-block text-[10px] px-2 py-0.5 bg-gray-200 text-gray-600 rounded-full font-semibold mt-0.5">
                                                            {METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="px-4 py-2 space-y-1">
                                                    {tx.items.map((item, i) => (
                                                        <div key={i} className="flex justify-between text-xs text-gray-600">
                                                            <span>{item.qty}× {item.name}</span>
                                                            <span className="font-mono">Rp {(item.price * item.qty).toLocaleString("id-ID")}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <QRScannerModal
                isOpen={showScanner}
                onClose={() => setShowScanner(false)}
                onApplyMember={handleQRFound}
            />
        </>
    );
}
