import { PosLocationProvider } from "@/components/pos/PosLocationContext";
import ShiftGuard from "@/components/pos/ShiftGuard";

export default function MobileLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // A clean standalone mobile UI lacking the desktop sidebar entirely
    return (
        <PosLocationProvider>
            <ShiftGuard>
                <div className="bg-gray-200 flex justify-center h-screen overflow-hidden bg-texture-light">
                    <div className="w-full h-full sm:h-[95vh] sm:my-auto sm:max-w-[430px] bg-gray-50 shadow-2xl relative flex flex-col sm:border sm:border-gray-300 sm:rounded-[3rem] overflow-hidden">
                        <main className="flex-1 overflow-y-auto w-full">
                            {children}
                        </main>
                    </div>
                </div>
            </ShiftGuard>
        </PosLocationProvider>
    );
}
