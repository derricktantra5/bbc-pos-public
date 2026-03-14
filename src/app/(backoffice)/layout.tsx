import Image from "next/image";
import Link from "next/link";
import { Home, MapPin, Package, Users, Warehouse, ChefHat, Award, Truck, TrendingUp, TrendingDown, BadgeDollarSign, ReceiptText } from "lucide-react";

export default function BackofficeLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex h-screen bg-bbc-secondary bg-texture-light">
            {/* Sidebar Placeholder */}
            <aside className="w-64 bg-bbc-primary bg-texture-dark text-white flex flex-col">
                <div className="p-4 border-b border-white/10 flex items-center justify-center py-6">
                    <Image src="/assets/images/mascot_traced.png" alt="BBC Mascot" width={80} height={80} className="object-contain" priority />
                </div>
                <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                    {/* Menu items will go here */}
                    <Link href="/" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Home className="w-5 h-5 opacity-70" />
                        <span>Dashboard</span>
                    </Link>
                    <Link href="/locations" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <MapPin className="w-5 h-5 opacity-70" />
                        <span>Master Locations</span>
                    </Link>
                    <Link href="/products" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Package className="w-5 h-5 opacity-70" />
                        <span>Products</span>
                    </Link>
                    <div className="pl-12 flex flex-col space-y-1">
                        <Link href="/categories" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Categories
                        </Link>
                        <Link href="/modifiers" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Modifiers
                        </Link>
                    </div>
                    <Link href="/inventory" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Warehouse className="w-5 h-5 opacity-70" />
                        <span>Inventory Items</span>
                    </Link>
                    <div className="pl-12 flex flex-col space-y-1">
                        <Link href="/suppliers" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Suppliers
                        </Link>
                    </div>
                    <Link href="/inventory/purchase-orders" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Truck className="w-5 h-5 opacity-70" />
                        <span>Purchase Orders</span>
                    </Link>
                    <Link href="/recipes" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <ChefHat className="w-5 h-5 opacity-70" />
                        <span>Recipe Builder</span>
                    </Link>
                    <Link href="/employees" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Users className="w-5 h-5 opacity-70" />
                        <span>Employees</span>
                    </Link>
                    <div className="pl-12 flex flex-col space-y-1">
                        <Link href="/employees/attendance" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Attendance Logs
                        </Link>
                        <Link href="/employees/kasbon" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Cash Advances
                        </Link>
                        <Link href="/employees/payroll" className="text-sm opacity-70 hover:opacity-100 hover:text-white transition-opacity py-1 block">
                            - Payroll Generator
                        </Link>
                    </div>
                    {/* Finance & Reports Group */}
                    <div className="pt-2">
                        <span className="text-xs font-semibold uppercase text-white/50 px-4">Finance & Reports</span>
                        <div className="flex flex-col space-y-1 mt-1">
                            <Link href="/finance/coa" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <BadgeDollarSign className="w-5 h-5 opacity-70" />
                                <span>Chart of Accounts</span>
                            </Link>
                            <Link href="/finance/income-statement" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <TrendingUp className="w-5 h-5 opacity-70" />
                                <span>Income Statement</span>
                            </Link>
                            <Link href="/finance/cashflow" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <TrendingDown className="w-5 h-5 opacity-70" />
                                <span>Cashflow</span>
                            </Link>
                            <Link href="/reports/sales" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <BadgeDollarSign className="w-5 h-5 opacity-70" />
                                <span>Sales Report</span>
                            </Link>
                            <Link href="/finance/opex" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <ReceiptText className="w-5 h-5 opacity-70" />
                                <span>OPEX Tracker</span>
                            </Link>
                            <Link href="/finance/assets" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                                <BadgeDollarSign className="w-5 h-5 opacity-70" />
                                <span>Asset & Capital</span>
                            </Link>
                        </div>
                    </div>
                    <Link href="/members" className="px-4 py-2 hover:bg-white/10 rounded cursor-pointer transition-colors flex items-center gap-3">
                        <Award className="w-5 h-5 opacity-70" />
                        <span>Members</span>
                    </Link>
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
