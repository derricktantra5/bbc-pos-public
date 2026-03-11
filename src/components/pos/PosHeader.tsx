"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { User, Wrench, MapPin } from "lucide-react";
import { usePosLocation, PosLocation } from "./PosLocationContext";

export default function PosHeader() {
    const { location, setLocation } = usePosLocation();
    const [locations, setLocations] = useState<PosLocation[]>([]);
    const [isSelecting, setIsSelecting] = useState(false);

    useEffect(() => {
        if (isSelecting || !location) {
            fetch("/api/locations")
                .then(res => res.json())
                .then(data => setLocations(data.filter((l: any) => l.type === "CAFE")))
                .catch(console.error);
        }
    }, [isSelecting, location]);

    const handleSelect = (loc: PosLocation) => {
        setLocation(loc);
        setIsSelecting(false);
    };

    return (
        <header className="h-16 bg-white bg-texture-light border-b border-gray-300 flex items-center justify-between px-6 shadow-md z-40 shrink-0 relative">
            <div className="flex items-center gap-4">
                <Image src="/assets/images/mascot_logo_dark.png" alt="BBC Logo" width={40} height={40} className="object-contain" priority />
                <div>
                    <h1 className="font-open-sauce font-bold text-lg leading-tight text-gray-900">BBC POS</h1>
                    <button
                        onClick={() => setIsSelecting(!isSelecting)}
                        className="text-xs text-bbc-primary font-bold flex items-center gap-1 hover:underline outline-none"
                    >
                        <MapPin className="w-3 h-3" />
                        {location ? location.name : "Select Location"}
                    </button>
                </div>
            </div>

            {isSelecting && (
                <div className="absolute top-16 left-16 bg-white shadow-xl border border-gray-200 rounded-lg py-2 w-64 z-50">
                    <div className="px-3 pb-2 mb-2 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
                        Available Branches
                    </div>
                    {locations.map(loc => (
                        <button
                            key={loc.id}
                            onClick={() => handleSelect(loc)}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-bbc-primary/10 hover:text-bbc-primary font-medium"
                        >
                            {loc.name}
                        </button>
                    ))}
                    {locations.length === 0 && (
                        <div className="px-4 py-2 text-sm text-gray-500">Loading branches...</div>
                    )}
                </div>
            )}

            <div className="flex items-center gap-4">
                <Link href="/pos/shift" className="flex items-center gap-2 px-3 py-2 bg-bbc-primary/10 hover:bg-bbc-primary/20 rounded-lg text-sm font-bold text-bbc-primary transition">
                    <span className="hidden sm:inline">End of Shift</span>
                </Link>
                <Link href="/pos/tools" className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition">
                    <Wrench className="w-4 h-4" />
                    <span className="hidden sm:inline">Tools</span>
                </Link>
                <div className="text-right">
                    <p className="font-semibold text-sm text-gray-900">Budi Barista</p>
                    <p className="text-xs text-gray-500">Cashier</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-gray-200 border-2 border-white shadow-sm flex items-center justify-center text-gray-500 overflow-hidden">
                    <User className="w-5 h-5 opacity-70" />
                </div>
            </div>

            {/* Click-away backdrop */}
            {isSelecting && (
                <div className="fixed inset-0 z-40" onClick={() => setIsSelecting(false)} />
            )}
        </header>
    );
}
