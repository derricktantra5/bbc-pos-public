"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type PosLocation = {
    id: string;
    name: string;
    type: string;
};

type PosLocationContextType = {
    location: PosLocation | null;
    setLocation: (loc: PosLocation) => void;
    isLoaded: boolean;
};

const PosLocationContext = createContext<PosLocationContextType>({
    location: null,
    setLocation: () => { },
    isLoaded: false,
});

export function PosLocationProvider({ children }: { children: ReactNode }) {
    const [location, setLocationState] = useState<PosLocation | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        const saved = localStorage.getItem("bbc_pos_location");
        if (saved) {
            try {
                setLocationState(JSON.parse(saved));
            } catch (e) {
                console.error("Failed to parse saved location");
            }
        }
        setIsLoaded(true);
    }, []);

    const setLocation = (loc: PosLocation) => {
        localStorage.setItem("bbc_pos_location", JSON.stringify(loc));
        setLocationState(loc);
    };

    return (
        <PosLocationContext.Provider value={{ location, setLocation, isLoaded }}>
            {children}
        </PosLocationContext.Provider>
    );
}

export function usePosLocation() {
    return useContext(PosLocationContext);
}
