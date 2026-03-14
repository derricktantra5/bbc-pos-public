"use client";

import { useState, useEffect } from "react";
import { Download, Search, CheckCircle, Clock, Banknote } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import APPaymentModal from "@/components/APPaymentModal";

export default function AccountsPayablePage() {
    const [apList, setApList] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    
    const [isPayModalOpen, setIsPayModalOpen] = useState(false);
    const [selectedAp, setSelectedAp] = useState<any>(null);

    const { showAlert } = useAlert();

    const fetchAP = async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/finance/ap");
            if (res.ok) {
                setApList(await res.json());
            } else {
                showAlert("Failed to load Accounts Payable", { type: "error" });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchAP();
    }, []);

    const filteredAp = apList.filter((ap) => 
        Object.values(ap).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

    const hqTotalLiability = apList.reduce((sum, item) => sum + item.remainingBalance, 0);

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold font-open-sauce text-gray-900">Accounts Payable (Hutang Supplier)</h1>
                    <p className="text-gray-500 text-sm mt-1">Track and pay outstanding debts from Purchase Orders.</p>
                </div>
                <div className="bg-red-50 border border-red-100 p-4 rounded-xl shadow-sm text-right">
                    <p className="text-xs text-red-600 font-semibold uppercase tracking-wider">Total Outstanding Debt</p>
                    <p className="text-2xl font-bold text-red-700">Rp {hqTotalLiability.toLocaleString("id-ID")}</p>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center gap-4">
                    <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search supplier, receipt code, or status..."
                            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary focus:border-transparent"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    {isLoading ? (
                        <div className="p-12 text-center text-gray-500">Loading Accounts Payable...</div>
                    ) : filteredAp.length === 0 ? (
                        <div className="p-12 text-center flex flex-col items-center justify-center text-gray-500">
                            <CheckCircle className="w-12 h-12 mb-4 text-green-300" />
                            <p>No outstanding accounts payable found. You&apos;re all cleared!</p>
                        </div>
                    ) : (
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-white">
                                <tr className="text-sm text-gray-500">
                                    <th className="px-6 py-3 text-left font-medium">Receipt ID & PO</th>
                                    <th className="px-6 py-3 text-left font-medium">Date</th>
                                    <th className="px-6 py-3 text-left font-medium">Supplier</th>
                                    <th className="px-6 py-3 text-right font-medium">Total Billed</th>
                                    <th className="px-6 py-3 text-right font-medium">Remaining Debt</th>
                                    <th className="px-6 py-3 text-center font-medium">Status</th>
                                    <th className="px-6 py-3 text-right font-medium">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {filteredAp.map((ap) => (
                                    <tr key={ap.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-semibold text-gray-900">RC-{ap.referenceId}</div>
                                            <div className="text-xs text-gray-500">PO-{ap.poRef}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {new Date(ap.date).toLocaleDateString('id-ID')}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-gray-900">{ap.supplier}</div>
                                            <div className="text-xs text-gray-500">{ap.location}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-500">
                                            Rp {ap.amountBilled.toLocaleString("id-ID")}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-red-600">
                                            Rp {ap.remainingBalance.toLocaleString("id-ID")}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-center">
                                            <span className={`px-2 flex items-center justify-center gap-1 mx-auto py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${ap.status === 'PARTIAL' ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-800'}`}>
                                                <Clock className="w-3 h-3" />
                                                {ap.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                                            <button
                                                onClick={() => {
                                                    setSelectedAp(ap);
                                                    setIsPayModalOpen(true);
                                                }}
                                                className="px-3 py-1 bg-bbc-primary/10 text-bbc-primary hover:bg-bbc-primary hover:text-white rounded-lg flex items-center gap-1 ml-auto font-medium transition-colors"
                                            >
                                                <Banknote className="w-4 h-4" />
                                                Pay Debt
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {selectedAp && (
                <APPaymentModal
                    isOpen={isPayModalOpen}
                    apData={selectedAp}
                    onClose={() => setIsPayModalOpen(false)}
                    onSuccess={() => {
                        setIsPayModalOpen(false);
                        fetchAP();
                    }}
                />
            )}
        </div>
    );
}
