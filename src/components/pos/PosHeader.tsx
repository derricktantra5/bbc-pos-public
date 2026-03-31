"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { MapPin, LogOut, UserCircle } from "lucide-react";
import { usePosLocation, PosLocation } from "./PosLocationContext";
import { useSession, signOut } from "next-auth/react";

export default function PosHeader() {
    const { location, setLocation } = usePosLocation();
    const [locations, setLocations] = useState<PosLocation[]>([]);
    const [isSelecting, setIsSelecting] = useState(false);
    const { data: session } = useSession();
    const username = session?.user.name ?? session?.user.username ?? "Barista";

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
        <header className="h-16 bg-white bg-texture-light border-b border-gray-300 flex items-center justify-between px-6 pl-16 shadow-md z-30 shrink-0 relative">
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


            {/* Click-away backdrop */}
            {isSelecting && (
                <div className="fixed inset-0 z-40" onClick={() => setIsSelecting(false)} />
            )}

            {/* User chip + logout */}
            <div className="flex items-center gap-2 ml-auto">
                <div className="flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5">
                    <UserCircle className="w-4 h-4 text-bbc-primary" />
                    <span className="text-sm font-bold text-gray-700">{username}</span>
                </div>
                <button
                    onClick={() => signOut({ callbackUrl: "/login" })}
                    title="Logout"
                    className="p-2 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                >
                    <LogOut className="w-4 h-4" />
                </button>
            </div>
        </header>
    );
}
