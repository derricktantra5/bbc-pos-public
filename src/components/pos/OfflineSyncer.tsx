"use client";

import { useEffect } from "react";
import { processSyncQueue } from "@/lib/syncQueue";

export default function OfflineSyncer() {
    useEffect(() => {
        // Run once on mount
        if (window.navigator.onLine) {
            processSyncQueue().catch(console.error);
        }

        // Run periodically every 30 seconds
        const interval = setInterval(() => {
            if (window.navigator.onLine) {
                processSyncQueue().catch(console.error);
            }
        }, 30000);

        // Listen for online events
        const handleOnline = () => {
            processSyncQueue().catch(console.error);
        };
        
        window.addEventListener("online", handleOnline);

        return () => {
            clearInterval(interval);
            window.removeEventListener("online", handleOnline);
        };
    }, []);

    return null;
}
