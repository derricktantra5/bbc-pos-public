import Image from "next/image";
import Link from "next/link";
import { User, Wrench } from "lucide-react";

export default function PosLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col h-screen bg-gray-50 bg-texture-light overflow-hidden">
            {/* Top Navigation Bar */}
            <header className="h-16 bg-white bg-texture-light border-b border-gray-300 flex items-center justify-between px-6 shadow-md z-10 shrink-0">
                <div className="flex items-center gap-4">
                    <Image src="/assets/images/mascot_logo_dark.png" alt="BBC Logo" width={40} height={40} className="object-contain" priority />
                    <div>
                        <h1 className="font-open-sauce font-bold text-lg leading-tight text-gray-900">BBC POS</h1>
                        <p className="text-xs text-gray-500 font-medium">Cafe Serpong</p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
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
            </header>

            {/* Main Content Area (Fullscreen for POS grid) */}
            <main className="flex-1 overflow-hidden relative">
                {children}
            </main>
        </div>
    );
}
