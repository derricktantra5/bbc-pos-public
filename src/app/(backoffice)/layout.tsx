"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Home, MapPin, Package, PackagePlus, Users, Warehouse, ChefHat, Award, Truck,
    TrendingUp, TrendingDown, ReceiptText, Menu, X, BookMarked, Scale,
    ChevronDown, ChevronUp, Layers, SlidersHorizontal, Tag, Store,
    ClipboardCheck, CreditCard, FileText, Building2, LineChart,
    LayoutDashboard, Utensils, Box, UsersRound, Calculator, BarChart3, Heart, CalendarDays, Banknote, Settings, LogOut, Trash2, Clock, RefreshCw
} from "lucide-react";
import { useSession, signOut } from "next-auth/react";

const navGroups = [
    {
        title: "Main",
        icon: LayoutDashboard,
        items: [
            { label: "Dashboard", href: "/", icon: Home },
            { label: "Master Locations", href: "/locations", icon: MapPin },
        ]
    },
    {
        title: "Menu & Catalog",
        icon: Utensils,
        items: [
            { label: "Products", href: "/products", icon: Package },
            { label: "Categories", href: "/categories", icon: Layers },
            { label: "Modifiers", href: "/modifiers", icon: SlidersHorizontal },
            { label: "Promos", href: "/promos", icon: Tag },
            { label: "Recipe Builder", href: "/recipes", icon: ChefHat },
        ]
    },
    {
        title: "Inventory & Supply",
        icon: Box,
        items: [
            { label: "Inventory Items", href: "/inventory", icon: Warehouse },
            { label: "Replenishment", href: "/inventory/replenishment", icon: RefreshCw },
            { label: "Batch Recipes", href: "/inventory/batch-recipes", icon: Layers },
            { label: "Opname History", href: "/inventory/opname-history", icon: ClipboardCheck },
            { label: "Suppliers", href: "/suppliers", icon: Store },
            { label: "Purchase Orders", href: "/inventory/purchase-orders", icon: Truck },
            { label: "Direct Receives", href: "/inventory/direct-receives", icon: PackagePlus },
            { label: "Moka Sync", href: "/moka-sync", icon: RefreshCw },
        ]
    },
    {
        title: "HR & Team",
        icon: UsersRound,
        items: [
            { label: "Employees Master", href: "/employees", icon: Users },
            { label: "Attendance Logs", href: "/employees/attendance", icon: ClipboardCheck },
            { label: "Shift Logs", href: "/employees/shifts", icon: CalendarDays },
            { label: "Jadwal Shift", href: "/employees/schedule", icon: CalendarDays },
            { label: "Shift Templates", href: "/employees/shift-types", icon: Clock },
            { label: "Cash Advances", href: "/employees/kasbon", icon: CreditCard },
            { label: "Payroll", href: "/employees/payroll", icon: FileText },
        ]
    },
    {
        title: "Finance & Accounting",
        icon: Calculator,
        items: [
            { label: "Chart of Accounts", href: "/finance/coa", icon: Layers },
            { label: "Manual Journal", href: "/finance/journal", icon: BookMarked },
            { label: "OPEX Tracker", href: "/finance/opex", icon: ReceiptText },
            { label: "Asset & Capital", href: "/finance/assets", icon: Building2 },
            { label: "Fixed Asset Register", href: "/finance/fixed-assets", icon: Package },
            { label: "Accounts Payable", href: "/finance/ap", icon: Banknote },
            { label: "Cash Withdrawals", href: "/finance/withdrawals", icon: TrendingDown },
            { label: "Tax Settings", href: "/finance/tax-settings", icon: Calculator },
            { label: "Bank Reconciliation", href: "/finance/reconcile-bank", icon: Banknote },
        ]
    },
    {
        title: "Reports & Analytics",
        icon: BarChart3,
        items: [
            { label: "Sales Report", href: "/reports/sales", icon: LineChart },
            { label: "Income Statement", href: "/finance/income-statement", icon: TrendingUp },
            { label: "Cashflow", href: "/finance/cashflow", icon: TrendingDown },
            { label: "Balance Sheet", href: "/finance/balance-sheet", icon: Scale },
        ]
    },
    {
        title: "Customer Retention",
        icon: Heart,
        items: [
            { label: "Members", href: "/members", icon: Award },
        ]
    },
    {
        title: "Configuration",
        icon: Settings,
        items: [
            { label: "Store Settings", href: "/settings", icon: Settings },
            { label: "Trash Bin", href: "/trash", icon: Trash2 },
        ]
    }
];

export default function BackofficeLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
    const pathname = usePathname();
    const { data: session } = useSession();

    const displayName = session?.user.username ?? "Owner";
    const initials = displayName.slice(0, 2).toUpperCase();

    // Auto-open groups that contain the active path
    useEffect(() => {
        const newOpenGroups: Record<string, boolean> = { ...openGroups };
        navGroups.forEach(group => {
            const hasActiveItem = group.items.some(item => 
                item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href)
            );
            if (hasActiveItem) {
                newOpenGroups[group.title] = true;
            } else if (newOpenGroups[group.title] === undefined) {
                // By default, open Main, Menu, and Reports
                if (group.title === "Main" || group.title === "Menu & Catalog" || group.title === "Reports & Analytics") {
                    newOpenGroups[group.title] = true;
                }
            }
        });
        setOpenGroups(newOpenGroups);
    }, [pathname]);

    const toggleGroup = (title: string) => {
        setOpenGroups(prev => ({ ...prev, [title]: !prev[title] }));
    };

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
            
            {/* Sidebar */}
            <aside className={`fixed md:static inset-y-0 left-0 z-50 w-72 bg-[#1A1F2B] bg-texture-dark text-white flex flex-col transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'} md:translate-x-0 overflow-hidden`}>
                <div className="p-4 border-b border-white/10 flex items-center justify-center py-6 shrink-0 bg-transparent">
                    <Image src="/assets/images/mascot_traced.png" alt="BBC Mascot" width={80} height={80} className="object-contain" priority />
                </div>
                
                <nav className="flex-1 p-4 space-y-4 overflow-y-auto">
                    {navGroups.map((group) => {
                        const isOpen = openGroups[group.title];
                        return (
                            <div key={group.title} className="space-y-1">
                                <button 
                                    onClick={() => toggleGroup(group.title)}
                                    className="w-full flex items-center justify-between px-2 py-2 text-[11px] font-bold uppercase tracking-wider text-white/50 hover:text-white/80 transition-colors"
                                >
                                    <div className="flex items-center gap-2">
                                        <group.icon className="w-4 h-4" />
                                        <span>{group.title}</span>
                                    </div>
                                    {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </button>
                                
                                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
                                    <div className="flex flex-col space-y-0.5 pt-1 border-l border-white/10 ml-4 pl-3">
                                        {group.items.map((item) => {
                                            const isActive = item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
                                            return (
                                                <Link 
                                                    key={item.href}
                                                    onClick={() => setIsSidebarOpen(false)} 
                                                    href={item.href} 
                                                    className={`px-3 py-2 rounded-lg cursor-pointer transition-colors flex items-center gap-3 text-sm font-medium
                                                        ${isActive 
                                                            ? 'bg-bbc-primary text-white shadow-md font-bold border border-white/10' 
                                                            : 'text-white/70 hover:bg-white/5 hover:text-white'
                                                        }`}
                                                >
                                                    <item.icon className={`w-4 h-4 ${isActive ? 'opacity-100' : 'opacity-60'}`} />
                                                    <span>{item.label}</span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </nav>
                
                <div className="p-4 border-t border-white/10 shrink-0 bg-transparent">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-bbc-primary flex items-center justify-center font-bold text-sm shadow-inner shrink-0">
                            {initials}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">{displayName}</p>
                            <p className="text-xs text-white/50 capitalize">{(session?.user.role ?? "owner").toLowerCase()}</p>
                        </div>
                        <button
                            onClick={() => signOut({ callbackUrl: "/login" })}
                            title="Logout"
                            className="p-2 rounded-lg text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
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
