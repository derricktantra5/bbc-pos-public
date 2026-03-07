import React from "react";

export default function PosLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col h-screen bg-gray-50 overflow-hidden">
            {/* Top Navigation Bar */}
            <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm z-10 shrink-0">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-bbc-primary rounded-lg flex items-center justify-center text-bbc-accent font-bold text-xl">
                        B
                    </div>
                    <div>
                        <h1 className="font-open-sauce font-bold text-lg leading-tight text-gray-900">BBC POS</h1>
                        <p className="text-xs text-gray-500 font-medium">Cafe Serpong</p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <div className="text-right">
                        <p className="font-semibold text-sm text-gray-900">Budi Barista</p>
                        <p className="text-xs text-gray-500">Cashier</p>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-gray-200 border-2 border-white shadow-sm flex items-center justify-center text-gray-500 overflow-hidden">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                            <path fillRule="evenodd" d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z" clipRule="evenodd" />
                        </svg>
                    </div>
                </div>
            </header>

            {/* Main Content Area (Fullscreen for POS grid) */}
            <main className="flex-1 overflow-hidden relative">
                {children}
            </main>
        </div>
    );
}
