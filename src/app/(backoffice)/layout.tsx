import React from "react";

export default function BackofficeLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex h-screen bg-bbc-secondary">
            {/* Sidebar Placeholder */}
            <aside className="w-64 bg-bbc-primary text-white flex flex-col">
                <div className="p-4 text-2xl font-bold font-open-sauce text-bbc-accent border-b border-white/10">
                    BBC Backoffice
                </div>
                <nav className="flex-1 p-4 space-y-2">
                    {/* Menu items will go here */}
                    <div className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors">
                        Dashboard
                    </div>
                    <div className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors">
                        Inventory
                    </div>
                    <div className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors">
                        Employees
                    </div>
                </nav>
                <div className="p-4 border-t border-white/10 text-sm opacity-50">
                    Admin User
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 overflow-auto p-8">
                {children}
            </main>
        </div>
    );
}
