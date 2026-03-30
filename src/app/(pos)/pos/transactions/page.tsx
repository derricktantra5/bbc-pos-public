"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, FileText, CheckCircle, RefreshCcw, X, Clock, Receipt, User, DollarSign, Printer } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import PosPageHeader from "@/components/pos/PosPageHeader";

// Simple Void Modal Component
function VoidModal({ isOpen, onClose, onConfirm }: { isOpen: boolean; onClose: () => void; onConfirm: (reason: string) => void }) {
    const [reason, setReason] = useState("");
    
    if (!isOpen) return null;
    
    return (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl overflow-hidden p-6 animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-red-600 flex items-center gap-2"><AlertTriangle className="w-6 h-6"/> Void Transaction</h3>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full"><X className="w-5 h-5"/></button>
                </div>
                <p className="text-sm text-gray-500 mb-4">Please provide a reason (Alasan Batal) for voiding this transaction.</p>
                <input 
                    type="text" 
                    value={reason} 
                    onChange={e => setReason(e.target.value)} 
                    placeholder="e.g. Broken item, Customer cancelled..." 
                    className="w-full border-2 border-gray-200 rounded-xl p-3 mb-6 focus:border-red-500 outline-none transition-colors font-medium text-sm" 
                    autoFocus
                />
                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 py-3 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                    <button onClick={() => { if(reason.trim()) onConfirm(reason); setReason(""); }} disabled={!reason.trim()} className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 disabled:opacity-50 transition-colors">Confirm Void</button>
                </div>
            </div>
        </div>
    );
}

export default function POSTransactionsPage() {
    const [transactions, setTransactions] = useState<any[]>([]);
    const [selectedTx, setSelectedTx] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const { showAlert } = useAlert();
    const [voidModalOpen, setVoidModalOpen] = useState(false);
    const [search, setSearch] = useState("");

    const filteredTransactions = transactions.filter(t => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const itemNames = (t.items || []).map((i: any) => i.product?.name || "").join(" ").toLowerCase();
        return (
            t.id?.toLowerCase().includes(q) ||
            t.paymentMethod?.toLowerCase().includes(q) ||
            String(t.totalGross).includes(q) ||
            itemNames.includes(q)
        );
    });

    const fetchTransactions = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/pos/transactions");
            if (!res.ok) throw new Error("Failed to fetch");
            const data = await res.json();
            setTransactions(data);
            if (data.length > 0 && (!selectedTx || !data.find((t: any) => t.id === selectedTx.id))) {
                setSelectedTx(data[0]);
            } else if (selectedTx) {
                setSelectedTx(data.find((t: any) => t.id === selectedTx.id));
            }
        } catch (error) {
            console.error(error);
            showAlert("Error occurred", { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTransactions();
    // eslint-disable-next-exhaustive-deps
    }, []);

    const handleVoid = async (id: string, reason: string) => {
        try {
            const res = await fetch("/api/pos/void", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ transactionId: id, voidReason: reason }),
            });

            if (res.ok) {
                showAlert("Transaction voided successfully", { type: "success" });
                fetchTransactions();
            } else {
                showAlert("Error occurred", { type: "error" });
            }
        } catch (error) {
            console.error(error);
            showAlert("Error occurred", { type: "error" });
        }
    };

    return (
        <div className="flex flex-col h-full bg-gray-50">
            <VoidModal 
                isOpen={voidModalOpen} 
                onClose={() => setVoidModalOpen(false)} 
                onConfirm={(reason) => { 
                    setVoidModalOpen(false); 
                    if (selectedTx) handleVoid(selectedTx.id, reason); 
                }} 
            />

            <PosPageHeader
                title="Today's Transactions"
                subtitle="Review & Void (Refund) active transactions"
                actions={
                    <button
                        onClick={fetchTransactions}
                        className="flex items-center gap-2 px-4 py-2 bg-white/15 text-white rounded-lg hover:bg-white/25 font-bold transition-all text-sm border border-white/20"
                    >
                        <RefreshCcw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </button>
                }
            />

            <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                {/* Left Pane: Transaction List */}
                <div className="w-full md:w-96 bg-white border-r border-gray-200 flex flex-col h-full">
                    <div className="p-4 border-b border-gray-100 bg-gray-50/50 space-y-3">
                        <h2 className="font-bold text-gray-700 flex items-center gap-2">
                            <Receipt className="w-5 h-5 text-bbc-primary" />
                            Recent Sales
                        </h2>
                        <input
                            type="text"
                            placeholder="Cari ID, metode, jumlah, item..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                        />
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                        {loading ? (
                            <div className="text-center p-8 text-gray-400 font-medium text-sm">Loading today&apos;s transactions...</div>
                        ) : transactions.length === 0 ? (
                            <div className="text-center p-8 flex flex-col items-center justify-center text-gray-400">
                                <FileText className="w-10 h-10 mb-2 text-gray-300" />
                                <p className="font-bold text-gray-500">No Transactions</p>
                            </div>
                        ) : (
                            filteredTransactions.map(t => (
                                <button 
                                    key={t.id} 
                                    onClick={() => setSelectedTx(t)}
                                    className={`w-full text-left p-3 rounded-xl border transition-all ${selectedTx?.id === t.id ? "border-bbc-primary bg-blue-50/50 shadow-sm" : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"}`}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="font-bold text-gray-900">Rp {t.totalGross.toLocaleString("id-ID")}</span>
                                        {t.status === "VOIDED" ? (
                                            <span className="text-[10px] font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full flex items-center gap-1"><AlertTriangle className="w-3 h-3"/> VOID</span>
                                        ) : (
                                            <span className="text-[10px] font-bold bg-green-100 text-green-700 px-2 py-0.5 rounded-full flex items-center gap-1"><CheckCircle className="w-3 h-3"/> SUCCESS</span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-gray-500 font-medium h-4 w-full truncate">
                                        <span>{new Date(t.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                        <span>•</span>
                                        <span className="uppercase">{t.paymentMethod}</span>
                                        <span>•</span>
                                        <span className="truncate">{t.items?.length || 0} items</span>
                                    </div>
                                </button>
                            ))
                        )}
                    </div>
                </div>

                {/* Right Pane: Transaction Detail */}
                <div className="flex-1 bg-gray-50 flex flex-col h-full overflow-hidden">
                    {selectedTx ? (
                        <div className="flex-1 overflow-y-auto p-4 md:p-8">
                            <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                                {/* Detail Header */}
                                <div className={`p-6 border-b ${selectedTx.status === "VOIDED" ? "bg-red-50 border-red-100" : "bg-white border-gray-100"}`}>
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                                        <div>
                                            <h2 className="text-2xl font-black text-gray-900 mb-1">Rp {selectedTx.totalGross.toLocaleString("id-ID")}</h2>
                                            <p className="text-sm font-medium text-gray-500 flex items-center gap-2">
                                                <Clock className="w-4 h-4" /> {new Date(selectedTx.createdAt).toLocaleString()}
                                            </p>
                                        </div>
                                        <div className="flex flex-col items-start md:items-end gap-2">
                                            {selectedTx.status === "VOIDED" ? (
                                                <span className="px-3 py-1 font-bold bg-red-100 text-red-700 rounded-lg flex items-center gap-2">
                                                    <AlertTriangle className="w-4 h-4" /> TRANSACTION VOIDED
                                                </span>
                                            ) : (
                                                <span className="px-3 py-1 font-bold bg-green-100 text-green-700 rounded-lg flex items-center gap-2">
                                                    <CheckCircle className="w-4 h-4" /> SUCCESSFUL
                                                </span>
                                            )}
                                            <span className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1">
                                                <DollarSign className="w-3 h-3" /> {selectedTx.paymentMethod}
                                            </span>
                                        </div>
                                    </div>
                                    {selectedTx.voidReason && (
                                        <div className="mt-4 p-3 bg-red-100/50 text-red-700 rounded-xl text-sm border border-red-200 font-medium">
                                            <span className="font-bold">Void Reason:</span> {selectedTx.voidReason}
                                        </div>
                                    )}
                                </div>

                                {/* Detail Body (Items) */}
                                <div className="p-6">
                                    <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 border-b pb-2">Order Items</h3>
                                    <div className="space-y-4">
                                        {selectedTx.items?.map((item: any) => (
                                                <div key={item.id} className="flex justify-between items-start pb-4 border-b border-gray-50 last:border-0">
                                                    <div className="flex gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 font-bold flex items-center justify-center text-sm">
                                                            {item.quantity}x
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-gray-800">{item.product?.name || "Unknown Product"}</p>
                                                            {item.modifiers && (() => {
                                                                try {
                                                                    const mods = JSON.parse(item.modifiers);
                                                                    let modOptions: any[] = [];
                                                                    if (Array.isArray(mods)) {
                                                                        modOptions = mods;
                                                                    } else if (mods.options && Array.isArray(mods.options)) {
                                                                        modOptions = mods.options;
                                                                    } else if (typeof mods === 'object') {
                                                                        // Old format `{ "Sugar": "Less Sugar" }`
                                                                        return (
                                                                            <div className="mt-1 space-y-0.5">
                                                                                {Object.entries(mods).map(([k, v]: [string, any], idx) => {
                                                                                    if (typeof v === 'string' || typeof v === 'number') {
                                                                                        return <p key={idx} className="text-xs text-gray-500 uppercase tracking-tight">• {k}: <span className="font-semibold text-gray-600">{v}</span></p>;
                                                                                    }
                                                                                    return null;
                                                                                })}
                                                                            </div>
                                                                        );
                                                                    }
                                                                    
                                                                    if (modOptions.length > 0) {
                                                                        return (
                                                                            <div className="mt-1 space-y-0.5">
                                                                                {modOptions.map((opt: any, idx: number) => (
                                                                                    <p key={idx} className="text-xs text-gray-500 uppercase tracking-tight">
                                                                                        • {opt.modifier?.name ? `${opt.modifier.name}: ` : ''}<span className="font-semibold text-gray-600">{opt.name || JSON.stringify(opt)}</span>
                                                                                    </p>
                                                                                ))}
                                                                            </div>
                                                                        );
                                                                    }
                                                                } catch (e) { return null; }
                                                                return null;
                                                            })()}
                                                        </div>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="font-bold text-gray-900">Rp {(item.priceAtSale * item.quantity).toLocaleString("id-ID")}</p>
                                                        <p className="text-xs text-gray-400">@ Rp {item.priceAtSale.toLocaleString("id-ID")}</p>
                                                    </div>
                                                </div>
                                        ))}
                                    </div>

                                    {/* Price Breakdown */}
                                    <div className="mt-6 pt-4 border-t border-gray-100 space-y-2">
                                        <div className="flex justify-between text-sm text-gray-500">
                                            <span>Subtotal</span>
                                            <span>Rp {(selectedTx.items || []).reduce((s: number, i: any) => s + i.priceAtSale * i.quantity, 0).toLocaleString("id-ID")}</span>
                                        </div>
                                        {Number(selectedTx.discountAmount) > 0 && (
                                            <div className="flex justify-between text-sm text-green-600">
                                                <span>Diskon</span>
                                                <span>- Rp {Number(selectedTx.discountAmount).toLocaleString("id-ID")}</span>
                                            </div>
                                        )}
                                        {Number(selectedTx.taxAmount) > 0 && (
                                            <div className="flex justify-between text-sm text-gray-500">
                                                <span>Pajak (PPN)</span>
                                                <span>Rp {Number(selectedTx.taxAmount).toLocaleString("id-ID")}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between font-black text-gray-900 text-base pt-2 border-t border-gray-100">
                                            <span>Total</span>
                                            <span>Rp {Number(selectedTx.totalGross).toLocaleString("id-ID")}</span>
                                        </div>
                                    </div>

                                    {selectedTx.member && (
                                        <div className="mt-8 pt-6 border-t border-gray-100">
                                            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3">Customer Info</h3>
                                            <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-100">
                                                <div className="w-10 h-10 bg-white shadow-sm border border-gray-200 rounded-full flex items-center justify-center text-bbc-primary">
                                                    <User className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-800">{selectedTx.member.name}</p>
                                                    <p className="text-xs text-gray-500 font-medium">{selectedTx.member.phone} • {selectedTx.member.cupCount} Cups</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Detail Actions */}
                                {selectedTx.status !== "VOIDED" && (
                                    <div className="p-6 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
                                        <button
                                            onClick={() => setVoidModalOpen(true)}
                                            className="px-6 py-2.5 bg-white border border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 font-bold rounded-xl transition-all shadow-sm"
                                        >
                                            Void Transaction
                                        </button>
                                        <button
                                            onClick={() => window.print()}
                                            className="px-6 py-2.5 bg-bbc-primary text-white hover:bg-bbc-primary/90 font-bold rounded-xl transition-all shadow-sm flex items-center gap-2"
                                        >
                                            <Printer className="w-4 h-4" /> Cetak Ulang
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-8">
                            <Receipt className="w-16 h-16 mb-4 text-gray-200" />
                            <p className="font-bold text-xl text-gray-400">Select a transaction</p>
                            <p className="text-sm mt-2">Click on any transaction from the list to view its details</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}