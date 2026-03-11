import { PosLocationProvider } from "@/components/pos/PosLocationContext";
import PosHeader from "@/components/pos/PosHeader";

export default function PosLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <PosLocationProvider>
            <div className="flex flex-col h-screen bg-gray-50 bg-texture-light overflow-hidden">
                <PosHeader />

                {/* Main Content Area (Fullscreen for POS grid) */}
                <main className="flex-1 overflow-hidden relative">
                    {children}
                </main>
            </div>
        </PosLocationProvider>
    );
}
