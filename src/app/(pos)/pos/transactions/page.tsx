"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, FileText, CheckCircle, RefreshCcw, X, Clock } from "lucide-react";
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
    const [loading, setLoading] = useState(true);
    const { showAlert } = useAlert();
    const [voidModalOpen, setVoidModalOpen] = useState(false);
    const [activeVoidId, setActiveVoidId] = useState(null);

    const fetchTransactions = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/pos/transactions");
            if (!res.ok) throw new Error("Failed to fetch");
            const data = await res.json();
            setTransactions(data);
        } catch (error) {
            console.error(error);
            showAlert("Error occurred", { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTransactions();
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
                onClose={() => { setVoidModalOpen(false); setActiveVoidId(null); }} 
                onConfirm={(reason) => { 
                    setVoidModalOpen(false); 
                    if (activeVoidId) handleVoid(activeVoidId, reason); 
                    setActiveVoidId(null);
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

            <div className="flex-1 overflow-y-auto p-6">
                {loading ? (
                    <div className="text-center p-12 text-gray-400 font-medium">Loading today&apos;s transactions...</div>
                ) : transactions.length === 0 ? (
                    <div className="text-center p-12 flex flex-col items-center justify-center text-gray-400 bg-white rounded-2xl border-2 border-dashed border-gray-200">
                        <FileText className="w-16 h-16 mb-4 text-gray-300" />
                        <p className="font-bold text-xl text-gray-600 mb-2">No Transactions Found</p>
                        <p className="text-sm">There are no transactions recorded today.</p>
                    </div>
                ) : (
                    <div className="space-y-3 max-w-4xl mx-auto">
                        {transactions.map(t => (
                            <div key={t.id} className={`p-4 border rounded-xl flex flex-col md:flex-row gap-4 items-start md:items-center justify-between bg-white shadow-sm ${t.status === "VOIDED" ? "border-red-200 bg-red-50/30" : "border-gray-200"}`}>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="font-bold text-gray-900 text-lg">Rp {t.totalGross.toLocaleString("id-ID")}</span>
                                        {t.status === "VOIDED" ? (
                                            <span className="px-2 py-0.5 text-xs font-bold bg-red-100 text-red-700 rounded-full flex items-center gap-1">
                                                <AlertTriangle className="w-3 h-3" /> VOIDED
                                            </span>
                                        ) : (
                                            <span className="px-2 py-0.5 text-xs font-bold bg-green-100 text-green-700 rounded-full flex items-center gap-1">
                                                <CheckCircle className="w-3 h-3" /> SUCCESS
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-3 text-xs text-gray-500 font-medium">
                                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(t.createdAt).toLocaleTimeString()}</span>
                                        <span className="uppercase px-2 py-0.5 bg-gray-100 rounded">{t.paymentMethod}</span>
                                        <span>{t.items?.length || 0} items</span>
                                    </div>
                                    {t.voidReason && (
                                        <p className="text-xs text-red-600 mt-2 font-medium bg-red-50 p-2 rounded border border-red-100">
                                            Reason: {t.voidReason}
                                        </p>
                                    )}
                                </div>
                                
                                {t.status !== "VOIDED" && (
                                    <button 
                                        onClick={() => { setActiveVoidId(t.id); setVoidModalOpen(true); }}
                                        className="px-4 py-2.5 border-2 border-red-500 text-red-600 hover:bg-red-50 font-bold rounded-lg transition-colors text-sm whitespace-nowrap w-full md:w-auto"
                                    >
                                        Refund / Void
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}