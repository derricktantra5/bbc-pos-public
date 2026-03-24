"use client";

import { useState, useEffect } from "react";
import { useAlert } from "@/components/ui/AlertContext";
import PosPageHeader from "@/components/pos/PosPageHeader";
import { Clock, UserCircle, CalendarDays, CheckCircle, Store, AlertTriangle, ArrowRight, DollarSign } from "lucide-react";

export default function ShiftsPage() {
    const { showAlert } = useAlert();
    const [shifts, setShifts] = useState<any[]>([]);
    const [selectedShift, setSelectedShift] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchShifts = async () => {
            try {
                const res = await fetch("/api/pos/shifts?limit=50");
                if (res.ok) {
                    const data = await res.json();
                    setShifts(data);
                    
                    // If there's an active shift in local web storage, try to find it
                    const activeOpenedAt = localStorage.getItem("bbc_shift_opened_at");
                    if (data.length > 0) {
                        if (activeOpenedAt) {
                            const active = data.find((s: any) => new Date(s.openedAt).toISOString() === activeOpenedAt && !s.closedAt);
                            setSelectedShift(active || data[0]);
                        } else {
                            setSelectedShift(data[0]);
                        }
                    }
                } else {
                    showAlert("Failed to load shifts", { type: "error" });
                }
            } catch (err) {
                showAlert("Error connecting to server", { type: "error" });
            } finally {
                setLoading(false);
            }
        };
        fetchShifts();
    }, [showAlert]);

    if (loading) {
        return (
            <div className="flex flex-col h-full bg-gray-50">
                <PosPageHeader title="Shift History" subtitle="View active and historical shift logs" />
                <div className="flex justify-center items-center flex-1">
                    <span className="w-8 h-8 border-4 border-gray-300 border-t-bbc-primary rounded-full animate-spin"></span>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-gray-50 overflow-hidden">
            <PosPageHeader title="Shift History" subtitle="View active and historical shift logs" />

            <div className="flex-1 overflow-hidden flex flex-col md:flex-row w-full max-w-none">
                
                {/* Left Pane - List of Shifts */}
                <div className="w-full md:w-[350px] lg:w-[400px] border-r border-gray-200 bg-white flex flex-col h-full flex-shrink-0">
                    <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                        <h2 className="font-black text-gray-800 flex items-center gap-2"><CalendarDays className="w-5 h-5 text-bbc-primary" /> Shift Logs</h2>
                        <span className="text-xs font-bold text-gray-500 bg-gray-200 px-2 py-1 rounded-full">{shifts.length} Records</span>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                        {shifts.map((shift) => {
                            const isActive = !shift.closedAt;
                            const isSelected = selectedShift?.id === shift.id;
                            return (
                                <button
                                    key={shift.id}
                                    onClick={() => setSelectedShift(shift)}
                                    className={`w-full text-left p-4 rounded-2xl border-2 transition-all ${
                                        isSelected 
                                        ? "border-bbc-primary bg-blue-50/50 shadow-sm" 
                                        : "border-gray-100 bg-white hover:border-gray-300 hover:bg-gray-50"
                                    }`}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex flex-col">
                                            <span className="font-black text-gray-900 leading-tight">
                                                {new Date(shift.openedAt).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                                            </span>
                                            <span className="text-xs font-bold text-gray-500 mt-1 flex items-center gap-1">
                                                <Store className="w-3 h-3" /> {shift.location?.name || "Unknown"}
                                            </span>
                                        </div>
                                        {isActive ? (
                                            <span className="text-[10px] font-bold bg-green-100 text-green-700 px-2.5 py-1 rounded-full flex items-center gap-1 uppercase tracking-wider">
                                                <span className="w-1.5 h-1.5 bg-green-600 rounded-full animate-pulse"></span> Active
                                            </span>
                                        ) : (
                                            <span className="text-[10px] font-bold bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full uppercase tracking-wider">Closed</span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-3 text-sm text-gray-600 mt-3 pt-3 border-t border-gray-100/80">
                                        <div className="flex items-center gap-1.5 font-medium"><Clock className="w-3.5 h-3.5" /> 
                                            {new Date(shift.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                        <ArrowRight className="w-3 h-3 text-gray-300" />
                                        <div className="flex items-center gap-1.5 font-medium">
                                            {shift.closedAt ? (
                                                <><Clock className="w-3.5 h-3.5 text-gray-400" /> {new Date(shift.closedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</>
                                            ) : (
                                                <span className="text-gray-400 italic text-xs">Ongoing</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="mt-2 text-xs font-bold text-gray-500 flex items-center gap-1">
                                        <UserCircle className="w-3 h-3" /> {shift.openedBy || "System"} 
                                        {shift.closedBy && shift.closedBy !== shift.openedBy && ` & ${shift.closedBy}`}
                                    </div>
                                </button>
                            );
                        })}
                        {shifts.length === 0 && (
                            <div className="text-center p-8 text-gray-400 font-medium text-sm">No historical shifts found.</div>
                        )}
                    </div>
                </div>

                {/* Right Pane - Shift Details */}
                <div className="flex-1 bg-gray-50/50 flex flex-col h-full overflow-hidden p-4 md:p-6 lg:p-8">
                    {selectedShift ? (
                        <div className="w-full max-w-4xl mx-auto space-y-6">
                            
                            {/* Header Panel */}
                            <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm relative overflow-hidden">
                                {selectedShift.closedAt ? (
                                    <div className="absolute top-0 right-0 p-3 bg-gray-100 rounded-bl-3xl border-b border-l border-gray-200 font-bold text-xs text-gray-500 uppercase tracking-widest flex items-center gap-1.5">
                                        <CheckCircle className="w-3.5 h-3.5" /> Shift Closed
                                    </div>
                                ) : (
                                    <div className="absolute top-0 right-0 p-3 bg-green-50 rounded-bl-3xl border-b border-l border-green-200 font-bold text-xs text-green-700 uppercase tracking-widest flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span> Active Shift
                                    </div>
                                )}
                                
                                <h1 className="text-3xl font-black text-gray-900 mb-2">
                                    {new Date(selectedShift.openedAt).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}
                                </h1>
                                <p className="text-gray-500 font-medium flex items-center gap-2">
                                    <Store className="w-4 h-4 text-bbc-primary" /> {selectedShift.location?.name || "Multiple Locations"}
                                </p>

                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
                                    <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Opened By</p>
                                        <p className="font-black text-gray-900 flex items-center gap-2"><UserCircle className="w-4 h-4 text-bbc-primary"/> {selectedShift.openedBy || "Unknown"}</p>
                                        <p className="text-xs text-gray-400 mt-1">{new Date(selectedShift.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                    </div>
                                    <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Closed By</p>
                                        {selectedShift.closedAt ? (
                                            <>
                                                <p className="font-black text-gray-900 flex items-center gap-2"><UserCircle className="w-4 h-4 text-gray-400"/> {selectedShift.closedBy || selectedShift.openedBy}</p>
                                                <p className="text-xs text-gray-400 mt-1">{new Date(selectedShift.closedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                            </>
                                        ) : (
                                            <p className="font-black text-gray-400 italic mt-2">Currently Active</p>
                                        )}
                                    </div>
                                    <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 lg:col-span-2 flex items-center gap-4">
                                        <div className="p-3 bg-blue-100 text-blue-600 rounded-xl">
                                            <Clock className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-0.5">Duration</p>
                                            <p className="font-black text-gray-900 text-lg">
                                                {(() => {
                                                    const endTime = selectedShift.closedAt ? new Date(selectedShift.closedAt) : new Date();
                                                    const diff = endTime.getTime() - new Date(selectedShift.openedAt).getTime();
                                                    const hours = Math.floor(diff / 3600000);
                                                    const minutes = Math.floor((diff % 3600000) / 60000);
                                                    return `${hours}h ${minutes}m ${!selectedShift.closedAt ? "(Ongoing)" : ""}`;
                                                })()}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Financial Summary */}
                            <div className="bg-white rounded-3xl overflow-hidden border border-gray-200 shadow-sm">
                                <div className="p-5 bg-gray-50/50 border-b border-gray-100 flex items-center gap-2">
                                    <DollarSign className="w-5 h-5 text-bbc-primary" />
                                    <h3 className="font-black text-gray-800">Cash Flow Report</h3>
                                </div>
                                <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="border-r border-gray-100 pr-6">
                                        <p className="text-sm font-bold text-gray-500 mb-1">Starting Drawer</p>
                                        <p className="text-2xl font-black text-gray-900">Rp {selectedShift.startingCash.toLocaleString("id-ID")}</p>
                                    </div>
                                    <div className="border-r border-gray-100 pr-6">
                                        <p className="text-sm font-bold text-gray-500 mb-1">System Expected Cash</p>
                                        <p className="text-2xl font-black text-blue-600">Rp {selectedShift.expectedCash.toLocaleString("id-ID")}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-gray-500 mb-1">Actual Declared Cash</p>
                                        {selectedShift.actualCash !== null ? (
                                            <p className="text-2xl font-black text-gray-900">Rp {selectedShift.actualCash.toLocaleString("id-ID")}</p>
                                        ) : (
                                            <p className="text-lg font-bold text-gray-400 italic">Pending Closure</p>
                                        )}
                                    </div>
                                </div>
                                
                                {selectedShift.actualCash !== null && (
                                    <div className={`p-4 text-center font-bold text-sm tracking-wide border-t border-gray-100 ${
                                        selectedShift.actualCash - selectedShift.expectedCash === 0 
                                            ? "bg-green-50 text-green-700"
                                            : selectedShift.actualCash - selectedShift.expectedCash > 0
                                                ? "bg-blue-50 text-blue-700" 
                                                : "bg-red-50 text-red-700"
                                    }`}>
                                        {selectedShift.actualCash - selectedShift.expectedCash === 0 ? (
                                            <span className="flex items-center justify-center gap-2"><CheckCircle className="w-4 h-4"/> DRAWER BALANCED PERFECTLY</span>
                                        ) : selectedShift.actualCash - selectedShift.expectedCash > 0 ? (
                                            `OVERAGE: +Rp ${(selectedShift.actualCash - selectedShift.expectedCash).toLocaleString("id-ID")}`
                                        ) : (
                                            <span className="flex items-center justify-center gap-2"><AlertTriangle className="w-4 h-4"/> SHORTAGE: -Rp ${(selectedShift.expectedCash - selectedShift.actualCash).toLocaleString("id-ID")}</span>
                                        )}
                                    </div>
                                )}
                            </div>

                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
                            <CalendarDays className="w-16 h-16 mb-4 text-gray-200" />
                            <p className="font-bold text-xl text-gray-400">No shift selected</p>
                            <p className="text-sm mt-2">Select a shift log from the left pane to view details</p>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
