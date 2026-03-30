"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAlert } from "@/components/ui/AlertContext";
import { PlayCircle, LogOut } from "lucide-react";
import { usePosLocation } from "@/components/pos/PosLocationContext";
import { fetchApi } from "@/lib/apiConfig";
import Image from "next/image";

// Routes that require an open shift — everything else is accessible even when shift is closed
const POS_TERMINAL_PATH = "/pos/pos";

export default function ShiftGuard({ children }: { children: React.ReactNode }) {
    const [shiftStatus, setShiftStatus] = useState<"loading" | "opened" | "closed">("loading");
    const [locations, setLocations] = useState<any[]>([]);
    const [selectedLocationId, setSelectedLocationId] = useState<string>("");
    const [shiftType, setShiftType] = useState<string>("PAGI");

    const pathname = usePathname();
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

        const selectedLoc = locations.find(l => l.id === selectedLocationId);
        if (selectedLoc) {
            setLocation(selectedLoc);
        }

        localStorage.setItem("bbc_shift_status", "opened");
        localStorage.setItem("bbc_shift_opened_at", new Date().toISOString());
        localStorage.setItem("bbc_shift_starting_cash", "0"); // Cashless — always 0
        localStorage.setItem("bbc_shift_type", shiftType);
        setShiftStatus("opened");
        showAlert(`Shift started at ${selectedLoc?.name || "selected location"}!`, { type: "success" });
    };

    const handleEndShift = () => {
         // Logic for ending shift normally goes through transaction check + cash audit
         // We handle this via the sidebar or end shift route, but for testing we can hook it here if needed
    };

    if (shiftStatus === "loading") return null;

    // Only block the main POS terminal when shift is closed — all other pages are accessible
    if (shiftStatus === "closed" && pathname !== POS_TERMINAL_PATH) {
        return <>{children}</>;
    }

    if (shiftStatus === "closed") {
        return (
            <div
                className="fixed inset-0 z-[200] flex items-center justify-center p-4"
                style={{
                    backgroundImage: "url('/assets/images/textured_bg_dark.png')",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                }}
            >
                {/* Dark overlay for depth */}
                <div className="absolute inset-0 bg-black/50" />

                <div className="relative z-10 max-w-sm w-full flex flex-col items-center animate-in zoom-in-95 duration-300">

                    {/* Logo + mascot */}
                    <div className="flex flex-col items-center mb-8">
                        <Image
                            src="/assets/images/mascot_traced.png"
                            alt="BBC Mascot"
                            width={80}
                            height={80}
                            className="mb-4 drop-shadow-xl"
                        />
                        <Image
                            src="/assets/images/bbc_logo_white.png"
                            alt="Big Brew Coffee"
                            width={160}
                            height={48}
                            className="object-contain drop-shadow-lg"
                        />
                        <p className="text-white/50 text-xs tracking-[0.25em] uppercase mt-2 font-medium">
                            cool people deserve coffee
                        </p>
                    </div>

                    {/* Card */}
                    <div className="w-full bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-6">
                        <h2 className="text-white text-lg font-bold text-center mb-1">Start Your Shift</h2>
                        <p className="text-white/50 text-xs text-center mb-6">
                            Select your outlet and shift type to open the register.
                        </p>

                        <div className="mb-4">
                            <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-2">
                                Outlet
                            </label>
                            <select
                                value={selectedLocationId}
                                onChange={e => setSelectedLocationId(e.target.value)}
                                className="w-full bg-white/10 border border-white/20 text-white rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:border-bbc-primary focus:ring-2 focus:ring-bbc-primary/40 transition-all"
                                style={{ colorScheme: "dark" }}
                            >
                                <option value="" className="bg-gray-900">— Choose Outlet —</option>
                                {locations.filter(l => l.type === "CAFE").map(loc => (
                                    <option key={loc.id} value={loc.id} className="bg-gray-900">{loc.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="mb-5">
                            <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-2">
                                Shift Type
                            </label>
                            <select
                                value={shiftType}
                                onChange={e => setShiftType(e.target.value)}
                                className="w-full bg-white/10 border border-white/20 text-white rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:border-bbc-primary focus:ring-2 focus:ring-bbc-primary/40 transition-all"
                                style={{ colorScheme: "dark" }}
                            >
                                <option value="PAGI" className="bg-gray-900">Pagi (Morning)</option>
                                <option value="MIDDLE" className="bg-gray-900">Middle (Afternoon)</option>
                                <option value="MALAM" className="bg-gray-900">Malam (Evening)</option>
                                <option value="LONG" className="bg-gray-900">Long Shift (Full Day)</option>
                            </select>
                        </div>

                        <button
                            onClick={handleOpenShift}
                            className="w-full py-3.5 bg-bbc-primary text-white rounded-xl font-bold text-sm hover:bg-bbc-primary/90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg shadow-bbc-primary/30"
                        >
                            <PlayCircle className="w-5 h-5" /> Open Register
                        </button>

                        <button
                            onClick={() => window.location.href = "/"}
                            className="w-full py-3 mt-2 text-white/40 hover:text-white/70 text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                        >
                            <LogOut className="w-3.5 h-3.5" /> Back to Dashboard
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
