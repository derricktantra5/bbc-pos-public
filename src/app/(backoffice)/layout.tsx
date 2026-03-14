"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Home, MapPin, Package, Users, Warehouse, ChefHat, Award, Truck, TrendingUp, TrendingDown, BadgeDollarSign, ReceiptText, Menu, X, BookMarked, Scale } from "lucide-react";

export default function BackofficeLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    return (
        <div className="flex h-screen bg-bbc-secondary bg-texture-light overflow-hidden">
            {/* Mobile Header */}
            <div className="md:hidden absolute top-0 left-0 right-0 z-40 flex items-center justify-between bg-bbc-primary p-4 text-white shadow-md">
                <div className="font-bold font-open-sauce">BBC ERP</div>
                <button onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
                    {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
            </div>

            {/* Main Wrapper */}
            <div className="flex flex-1 w-full pt-[60px] md:pt-0">

            {/* Sidebar Overlay */}
            {isSidebarOpen && (
                <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setIsSidebarOpen(false)} />
            )}
            
            <aside className={`fixed md:static inset-y-0 left-0 z-50 w-64 bg-bbc-primary bg-texture-dark text-white flex flex-col transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 overflow-y-auto max-h-screen`}>
                <div className="p-4 border-b border-white/10 flex items-center justify-center py-6">
                    <Image src="/assets/images/mascot_traced.png" alt="BBC Mascot" width={80} height={80} className="object-contain" priority />
                </div>
                <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                    {/* Menu items will go here */}
                    <Link onClick={() => setIsSidebarOpen(false)} href="/" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Home className="w-5 h-5 opacity-70" />
                        <span>Dashboard</span>
                    </Link>
                    <Link onClick={() => setIsSidebarOpen(false)} href="/locations" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <MapPin className="w-5 h-5 opacity-70" />
                        <span>Master Locations</span>
                    </Link>
                    <Link onClick={() => setIsSidebarOpen(false)} href="/products" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Package className="w-5 h-5 opacity-70" />
                        <span>Products</span>
                    </Link>
                    <div className="pl-12 flex flex-col space-y-1">
                        <Link onClick={() => setIsSidebarOpen(false)} href="/categories" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Categories
                        </Link>
                        <Link onClick={() => setIsSidebarOpen(false)} href="/modifiers" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Modifiers
                        </Link>
                        <Link onClick={() => setIsSidebarOpen(false)} href="/promos" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Promos
                        </Link>
                        <Link onClick={() => setIsSidebarOpen(false)} href="/promos" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Promos
                        </Link>
                    </div>
                    <Link onClick={() => setIsSidebarOpen(false)} href="/inventory" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Warehouse className="w-5 h-5 opacity-70" />
                        <span>Inventory Items</span>
                    </Link>
                    <div className="pl-12 flex flex-col space-y-1">
                        <Link onClick={() => setIsSidebarOpen(false)} href="/suppliers" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Suppliers
                        </Link>
                    </div>
                    <Link onClick={() => setIsSidebarOpen(false)} href="/inventory/purchase-orders" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Truck className="w-5 h-5 opacity-70" />
                        <span>Purchase Orders</span>
                    </Link>
                    <Link onClick={() => setIsSidebarOpen(false)} href="/recipes" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <ChefHat className="w-5 h-5 opacity-70" />
                        <span>Recipe Builder</span>
                    </Link>
                    <Link onClick={() => setIsSidebarOpen(false)} href="/employees" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Users className="w-5 h-5 opacity-70" />
                        <span>Employees</span>
                    </Link>
                    <div className="pl-12 flex flex-col space-y-1">
                        <Link onClick={() => setIsSidebarOpen(false)} href="/employees/attendance" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Attendance Logs
                        </Link>
                        <Link onClick={() => setIsSidebarOpen(false)} href="/employees/kasbon" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Cash Advances
                        </Link>
                        <Link onClick={() => setIsSidebarOpen(false)} href="/employees/payroll" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Payroll Generator
                        </Link>
                    </div>
                    {/* Finance & Reports Group */}
                    <div className="pt-2">
                        <span className="text-xs font-semibold uppercase text-white/50 px-4">Finance & Reports</span>
                        <div className="flex flex-col space-y-1 mt-1">
                            <Link onClick={() => setIsSidebarOpen(false)} href="/finance/coa" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <BadgeDollarSign className="w-5 h-5 opacity-70" />
                                <span>Chart of Accounts</span>
                            </Link>
                            <Link onClick={() => setIsSidebarOpen(false)} href="/finance/journal" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <BookMarked className="w-5 h-5 opacity-70" />
                                <span>Manual Journal</span>
                            </Link>
                            <Link onClick={() => setIsSidebarOpen(false)} href="/finance/income-statement" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <TrendingUp className="w-5 h-5 opacity-70" />
                                <span>Income Statement</span>
                            </Link>
                            <Link onClick={() => setIsSidebarOpen(false)} href="/finance/cashflow" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <TrendingDown className="w-5 h-5 opacity-70" />
                                <span>Cashflow</span>
                            </Link>
                            <Link onClick={() => setIsSidebarOpen(false)} href="/finance/balance-sheet" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <Scale className="w-5 h-5 opacity-70" />
                                <span>Balance Sheet</span>
                            </Link>
                            <Link onClick={() => setIsSidebarOpen(false)} href="/reports/sales" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <BadgeDollarSign className="w-5 h-5 opacity-70" />
                                <span>Sales Report</span>
                            </Link>
                            <Link onClick={() => setIsSidebarOpen(false)} href="/finance/opex" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <ReceiptText className="w-5 h-5 opacity-70" />
                                <span>OPEX Tracker</span>
                            </Link>
                            <Link onClick={() => setIsSidebarOpen(false)} href="/finance/assets" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <BadgeDollarSign className="w-5 h-5 opacity-70" />
                                <span>Asset & Capital</span>
                            </Link>
                        </div>
                    </div>
                    <Link onClick={() => setIsSidebarOpen(false)} href="/members" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Award className="w-5 h-5 opacity-70" />
                        <span>Members</span>
                    </Link>
                </nav>
                <div className="p-4 border-t border-white/10 text-sm opacity-50">
                    Admin User
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 overflow-auto p-4 md:p-8 relative">
                {children}
            </main>
            </div>
        </div>
    );
}
