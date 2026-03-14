import { useState } from "react";
import { X, CheckCircle, AlertTriangle } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

interface APPaymentModalProps {
    isOpen: boolean;
    apData: {
        id: string; // POReceipt ID
        referenceId: string; // Receipt number
        poRef: string; // Original PO Number
        supplier: string;
        location: string;
        date: string;
        amountBilled: number;
        previousPaidAmount: number;
        remainingBalance: number;
        status: string;
    } | null;
    onClose: () => void;
    onSuccess: () => void;
}

export default function APPaymentModal({ isOpen, apData, onClose, onSuccess }: APPaymentModalProps) {
    const [isLoading, setIsLoading] = useState(false);
    
    // Default to the full remaining balance
    const [amountToPay, setAmountToPay] = useState<number>(apData?.remainingBalance || 0);

    const { showAlert } = useAlert();

    // Reset amount when modal opens/changes
    useState(() => {
        if (apData) setAmountToPay(apData.remainingBalance);
    });

    if (!isOpen || !apData) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (amountToPay <= 0) {
            showAlert("Payment amount must be greater than zero.", { type: "error" });
            return;
        }

        if (amountToPay > apData.remainingBalance) {
            showAlert("Cannot pay more than the remaining balance.", { type: "warning" });
            return;
        }

        setIsLoading(true);

        try {
            const res = await fetch("/api/finance/ap", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    receiptId: apData.id,
                    amount: amountToPay,
                    notes: `Payment for Receipt RC-${apData.referenceId} via AP Module`
                })
            });

            if (res.ok) {
                showAlert("Payment recorded successfully.", { type: "success" });
                onSuccess(); // Close and bubble up refresh
            } else {
                const data = await res.json();
                showAlert(data.error || "Failed to process payment.", { type: "error" });
            }
        } catch (error) {
            console.error(error);
            showAlert("A network error occurred.", { type: "error" });
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center p-6 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-bbc-primary" />
                        Pay Supplier Debt
                    </h2>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500 hover:text-gray-700">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    {/* Context Header */}
                    <div className="bg-gray-50 p-4 rounded-lg flex flex-col gap-2">
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Receipt Ref:</span>
                            <span className="font-semibold text-gray-900">RC-{apData.referenceId} (PO-{apData.poRef})</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Supplier:</span>
                            <span className="font-medium text-gray-900">{apData.supplier}</span>
                        </div>
                        <div className="mt-2 pt-2 border-t border-gray-200 flex justify-between">
                            <span className="text-gray-600 font-medium">Billed:</span>
                            <span className="text-gray-700">Rp {apData.amountBilled.toLocaleString("id-ID")}</span>
                        </div>
                        <div className="flex justify-between mb-2">
                            <span className="text-gray-600 font-medium">Paid so far:</span>
                            <span className="text-green-600">Rp {apData.previousPaidAmount.toLocaleString("id-ID")}</span>
                        </div>
                        <div className="bg-red-50 p-3 rounded-lg border border-red-100 flex justify-between items-center">
                            <span className="text-red-800 font-bold uppercase tracking-wider text-xs">Remaining Balance To Pay</span>
                            <span className="font-bold text-xl text-red-700">Rp {apData.remainingBalance.toLocaleString("id-ID")}</span>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <label className="block text-sm font-medium text-gray-700">Enter Payment Amount</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">Rp</span>
                            <input
                                type="number"
                                required
                                min="1"
                                max={apData.remainingBalance}
                                value={amountToPay || ""}
                                onChange={(e) => setAmountToPay(Number(e.target.value))}
                                className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-bbc-primary focus:border-bbc-primary text-lg font-semibold"
                            />
                        </div>
                        
                        {amountToPay > 0 && amountToPay < apData.remainingBalance && (
                            <div className="flex items-start gap-2 text-sm text-amber-700 bg-amber-50 p-3 rounded-lg">
                                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                                <p>You are making a <b>partial payment</b>. The remaining balance of Rp {(apData.remainingBalance - amountToPay).toLocaleString("id-ID")} will remain UNPAID.</p>
                            </div>
                        )}
                        {amountToPay === apData.remainingBalance && (
                            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 p-3 rounded-lg">
                                <CheckCircle className="w-4 h-4 shrink-0" />
                                <p>This will fully settle the debt for this receipt. (Status -&gt; PAID)</p>
                            </div>
                        )}
                    </div>
                    
                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-bbc-primary focus:ring-offset-2 transition-colors disabled:opacity-50"
                            disabled={isLoading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2 text-sm font-medium text-white bg-bbc-primary border border-transparent rounded-lg hover:bg-bbc-primary/90 focus:outline-none focus:ring-2 focus:ring-bbc-primary focus:ring-offset-2 transition-colors disabled:opacity-50 flex flex-row items-center justify-center gap-2"
                            disabled={isLoading}
                        >
                            {isLoading ? "Processing..." : "Submit Payment"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}