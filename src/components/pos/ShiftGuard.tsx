"use client";

import { useEffect, useState } from "react";
import { useAlert } from "@/components/ui/AlertContext";
import { ClipboardList, PlayCircle, LogOut } from "lucide-react";
import { usePosLocation } from "@/components/pos/PosLocationContext";
import { fetchApi } from "@/lib/apiConfig";

export default function ShiftGuard({ children }: { children: React.ReactNode }) {
    const [shiftStatus, setShiftStatus] = useState<"loading" | "opened" | "closed">("loading");
    const [expectedCash, setExpectedCash] = useState<number>(0);
    const [locations, setLocations] = useState<any[]>([]);
    const [selectedLocationId, setSelectedLocationId] = useState<string>("");
    
    const { showAlert } = useAlert();
    const { location, setLocation } = usePosLocation();

    useEffect(() => {
        // Quick localstorage check for simple implementation
        const status = localStorage.getItem("bbc_shift_status");
        if (status === "opened") {
            setShiftStatus("opened");
        } else {
            setShiftStatus("closed");
            fetchApi("/api/locations")
                .then(res => res.json())
                .then(data => setLocations(data))
                .catch(err => console.error("Failed to fetch locations", err));
        }
    }, []);

    useEffect(() => {
        if (location) {
            setSelectedLocationId(location.id);
        }
    }, [location]);

    const handleOpenShift = () => {
        if (!selectedLocationId) {
            showAlert("Please select a valid location for this shift.", { type: "error" });
            return;
        }
        if (expectedCash < 0) {
            showAlert("Starting cash must be 0 or more", { type: "error" });
            return;
        }

        const selectedLoc = locations.find(l => l.id === selectedLocationId);
        if (selectedLoc) {
            setLocation(selectedLoc);
        }

        localStorage.setItem("bbc_shift_status", "opened");
        localStorage.setItem("bbc_shift_opened_at", new Date().toISOString());
        localStorage.setItem("bbc_shift_starting_cash", expectedCash.toString());
        setShiftStatus("opened");
        showAlert(`Shift started at ${selectedLoc?.name || "selected location"}!`, { type: "success" });
    };

    const handleEndShift = () => {
         // Logic for ending shift normally goes through transaction check + cash audit
         // We handle this via the sidebar or end shift route, but for testing we can hook it here if needed
    };

    if (shiftStatus === "loading") return null;

    if (shiftStatus === "closed") {
        return (
            <div className="fixed inset-0 z-[200] bg-gray-50 flex items-center justify-center p-4">
                <div className="bg-white max-w-md w-full rounded-3xl shadow-2xl p-8 border border-gray-100 flex flex-col items-center animate-in zoom-in-95 duration-300">
                    <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-6">
                        <ClipboardList className="w-10 h-10" />
                    </div>
                    <h2 className="text-2xl font-bold font-open-sauce mb-2 text-center">Start Your Shift</h2>
                    <p className="text-gray-500 text-center text-sm mb-8 px-4">
                        You must open a hardware shift before you can process transactions or access the POS terminal.
                    </p>

                    <div className="w-full space-y-4 mb-8 text-left">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">1. Select Location (Cafe)</label>
                            <select 
                                value={selectedLocationId}
                                onChange={e => setSelectedLocationId(e.target.value)}
                                className="w-full border-2 border-gray-200 rounded-xl p-4 focus:outline-none focus:border-bbc-primary focus:ring-4 focus:ring-bbc-primary/20 transition-all font-semibold"
                            >
                                <option value="">-- Choose Outlet --</option>
                                {locations.filter(l => l.type === "CAFE").map(loc => (
                                    <option key={loc.id} value={loc.id}>{loc.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="pt-2">
                            <label className="block text-sm font-bold text-gray-700 mb-2">2. Drawer Starting Cash (Rp)</label>
                            <input 
                                type="number" 
                                value={expectedCash || ""} 
                                onChange={(e) => setExpectedCash(Number(e.target.value) || 0)}
                                className="w-full text-2xl font-bold text-center border-2 border-gray-200 rounded-xl p-4 focus:outline-none focus:border-bbc-primary focus:ring-4 focus:ring-bbc-primary/20 transition-all text-bbc-primary"
                                placeholder="0"
                            />
                        </div>
                    </div>

                    <button 
                        onClick={handleOpenShift}
                        className="w-full py-4 bg-bbc-primary text-white rounded-xl font-bold text-lg hover:bg-bbc-primary/90 transition-all flex items-center justify-center gap-2 shadow-lg shadow-bbc-primary/30"
                    >
                        <PlayCircle className="w-6 h-6" /> Open Register
                    </button>
                    
                    <button 
                        onClick={() => window.location.href = "/"}
                        className="w-full py-4 mt-3 bg-gray-50 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
                    >
                        <LogOut className="w-4 h-4" /> Go Back to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
