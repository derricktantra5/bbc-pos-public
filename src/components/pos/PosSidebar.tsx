"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
    Menu, X, Home, Clock, ArrowRightLeft, ClipboardCopy, 
    Beaker, Printer, FileText, Settings, UserCircle, AlertCircle, CalendarDays 
} from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function PosSidebar() {
    const [isOpen, setIsOpen] = useState(false);
    const pathname = usePathname();
    const { showAlert, showConfirm } = useAlert();

    const menuItems = [
        { path: "/pos", label: "POS Terminal", icon: <Home className="w-5 h-5" /> },
        { path: "/pos/transactions", label: "Transactions", icon: <FileText className="w-5 h-5" /> },
        { path: "/pos/attendance", label: "Clock In/Out", icon: <Clock className="w-5 h-5" /> },
        { path: "/pos/batch", label: "Batch Production", icon: <Beaker className="w-5 h-5" /> },
        { path: "/pos/opname", label: "Stock Opname", icon: <ClipboardCopy className="w-5 h-5" /> },
        { path: "/pos/transfer", label: "Stock Transfer", icon: <ArrowRightLeft className="w-5 h-5" /> },
        { path: "/pos/shifts", label: "Shift Logs", icon: <CalendarDays className="w-5 h-5" /> },
        { path: "/pos/print-settings", label: "Print Settings", icon: <Printer className="w-5 h-5" /> },
        
    ];

    const handleEndShift = async () => {
        const isConfirmed = await showConfirm("Are you sure you want to end your shift? This will log you out of POS.", { destructive: true });
        if(isConfirmed) {
            localStorage.removeItem("bbc_shift_status");
            localStorage.removeItem("bbc_shift_opened_at");
            localStorage.removeItem("bbc_shift_starting_cash");
            showAlert("Shift ended successfully.", { type: "success" });
            setIsOpen(false);
            window.location.href = "/pos";
        }
    };

    return (
        <>
            {/* Hamburger Toggle Button (Top-left, inside header area) */}
            <button 
                onClick={() => setIsOpen(true)}
                className="fixed top-3 left-4 z-50 p-2.5 bg-bbc-primary text-white rounded-xl shadow-md hover:bg-bbc-primary/90 flex items-center justify-center transition-all"
            >
                <Menu className="w-5 h-5" />
            </button>

            {/* Overlay */}
            {isOpen && (
                <div 
                    className="fixed inset-0 bg-black/60 z-[100] transition-opacity"
                    onClick={() => setIsOpen(false)}
                />
            )}

            {/* Sidebar Drawer */}
            <div className={`fixed inset-y-0 left-0 w-72 bg-white shadow-2xl z-[101] transform transition-transform duration-300 ease-in-out flex flex-col ${isOpen ? "translate-x-0" : "-translate-x-full"}`}>
                <div className="p-6 bg-bbc-primary text-white flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold font-open-sauce">POS Tools</h2>
                        <p className="text-xs opacity-80 mt-1 flex items-center gap-1"><UserCircle className="w-3 h-3"/> Operator: BBC Admin</p>
                    </div>
                    <button 
                        onClick={() => setIsOpen(false)} 
                        className="p-2 hover:bg-white/20 rounded-full transition-colors"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 pl-2">Navigation</p>
                    {menuItems.map((item) => {
                        const isActive = pathname === item.path;
                        return (
                            <Link 
                                key={item.path} 
                                href={item.path}
                                onClick={() => setIsOpen(false)}
                                className={`flex items-center gap-3 w-full p-3 rounded-xl transition-all font-medium ${
                                    isActive 
                                    ? "bg-bbc-primary/10 text-bbc-primary font-bold border border-bbc-primary/20" 
                                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 border border-transparent"
                                }`}
                            >
                                {item.icon}
                                {item.label}
                            </Link>
                        );
                    })}
                </div>

                <div className="p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
                    <button 
                        onClick={handleEndShift}
                        className="flex-1 py-3 px-4 bg-red-50 text-red-600 font-bold rounded-xl border border-red-100 hover:bg-red-100 transition-colors flex justify-center items-center gap-2 text-sm"
                    >
                        <AlertCircle className="w-4 h-4" /> End Active Shift
                    </button>
                </div>
            </div>
        </>
    );
}
