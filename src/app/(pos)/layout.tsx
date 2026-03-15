import { PosLocationProvider } from "@/components/pos/PosLocationContext";
import PosHeader from "@/components/pos/PosHeader";
import PosSidebar from "@/components/pos/PosSidebar";
import ShiftGuard from "@/components/pos/ShiftGuard";
import OfflineSyncer from "@/components/pos/OfflineSyncer";

export default function PosLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <PosLocationProvider>
            <ShiftGuard>
                <OfflineSyncer />
                <div className="flex flex-col h-screen bg-gray-50 bg-texture-light overflow-hidden">
                    {/* Portrait Block (Forces Landscape) */}
                    <div className="flex landscape:hidden z-[9999] fixed inset-0 bg-bbc-primary flex-col items-center justify-center p-8 text-center text-white">
                        <svg className="w-16 h-16 mb-4 animate-[spin_2s_ease-in-out_infinite]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        <h2 className="text-2xl font-bold mb-2">Please Rotate Device</h2>
                        <p className="opacity-80">The POS interface is designed for landscape (tablet) orientation.</p>
                    </div>

                    <div className="hidden landscape:flex flex-col h-full w-full relative">
                        <PosSidebar />
                        <PosHeader />

                        {/* Main Content Area (Fullscreen for POS grid) */}
                        <main className="flex-1 overflow-hidden relative pl-0">
                            {children}
                        </main>
                    </div>
                </div>
            </ShiftGuard>
        </PosLocationProvider>
    );
}
