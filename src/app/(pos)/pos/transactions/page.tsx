"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, AlertTriangle, FileText, CheckCircle, RefreshCcw } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function POSTransactionsPage() {
    const [transactions, setTransactions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const { showAlert } = useAlert();

    const fetchTransactions = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/pos/transactions");
            if (!res.ok) throw new Error("Failed to fetch");
            const data = await res.json();
            setTransactions(data);
        } catch (error) {
            console.error(error);
            showAlert("Failed to load transactions", { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTransactions();
    }, []);

    const handleVoid = async (id: string) => {
        const reason = prompt("Enter void reason (Alasan Batal):");
        if (!reason) return;

        try {
            const res = await fetch("/api/pos/void", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ transactionId: id, voidReason: reason }),
            });

            if (res.ok) {
                showAlert("Transaction voided & stock restored", { type: "success" });
                fetchTransactions(); // Refresh
            } else {
                const err = await res.json();
                showAlert(`Error: ${err.error}`, { type: "error" });
            }
        } catch (error) {
            console.error(error);
            showAlert("Network error during void", { type: "error" });
        }
    };

    return (
        <div className="min-h-full bg-gray-50 flex items-start justify-center p-4">
            <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden mt-8">
                <header className="bg-bbc-primary text-white p-6 flex flex-col items-center relative">
                    <Link href="/pos" className="absolute left-6 top-6 p-2 rounded-full hover:bg-white/20 transition">
                        <ArrowLeft className="w-6 h-6" />
                    </Link>
                    <button onClick={fetchTransactions} className="absolute right-6 top-6 p-2 rounded-full hover:bg-white/20 transition">
                        <RefreshCcw className="w-5 h-5" />
                    </button>
                    <h1 className="text-2xl font-bold font-open-sauce">Today's Transactions</h1>
                    <p className="opacity-80 text-sm mt-1">Review & Void (Refund) active transactions</p>
                </header>

                <div className="p-6">
                    {loading ? (
                        <div className="text-center p-12 text-gray-400">Loading today's transactions...</div>
                    ) : transactions.length === 0 ? (
                        <div className="text-center p-12 flex flex-col items-center text-gray-400">
                            <FileText className="w-12 h-12 mb-4 opacity-30" />
                            <p>No transactions yet for today.</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {transactions.map(t => (
                                <div key={t.id} className={`p-4 border rounded-xl flex flex-col md:flex-row gap-4 items-start md:items-center justify-between ${t.status === "VOIDED" ? "border-red-200 bg-red-50/50" : "border-gray-200 bg-white"}`}>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="font-bold text-gray-900 text-lg">Rp {t.totalGross.toLocaleString('id-ID')}</span>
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
                                            <span>{t.items.length} items</span>
                                        </div>
                                        {t.voidReason && (
                                            <p className="text-xs text-red-600 mt-2 font-medium bg-red-50 p-2 rounded border border-red-100">
                                                Reason: {t.voidReason}
                                            </p>
                                        )}
                                    </div>
                                    
                                    {t.status !== "VOIDED" && (
                                        <button 
                                            onClick={() => handleVoid(t.id)}
                                            className="px-4 py-2 border-2 border-red-500 text-red-600 hover:bg-red-50 font-bold rounded-lg transition-colors text-sm whitespace-nowrap w-full md:w-auto"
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
        </div>
    );
}
