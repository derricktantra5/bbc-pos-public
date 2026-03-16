"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DateRangePicker, { DateRange } from "./ui/DateRangePicker";

function DashboardHeaderContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");

    const currentRange: DateRange = {
        from: fromParam ? new Date(fromParam) : undefined,
        to: toParam ? new Date(toParam) : undefined
    };

    const handleRangeChange = (range: DateRange) => {
        const params = new URLSearchParams(searchParams.toString());
        if (range.from) {
            params.set("from", range.from.toISOString());
        } else {
            params.delete("from");
        }
        
        if (range.to) {
            params.set("to", range.to.toISOString());
        } else {
            params.delete("to");
        }

        router.push(`/?${params.toString()}`);
    };

    return (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Dashboard</h1>
                <p className="text-gray-600 mt-1">BBC Micro-ERP Operating Summary</p>
            </div>
            <div>
                <DateRangePicker 
                    value={currentRange} 
                    onChange={handleRangeChange} 
                    align="right"
                />
            </div>
        </div>
    );
}

export default function DashboardHeader() {
    return (
        <Suspense fallback={<div className="h-16 animate-pulse bg-gray-200 rounded-lg"></div>}>
            <DashboardHeaderContent />
        </Suspense>
    );
}