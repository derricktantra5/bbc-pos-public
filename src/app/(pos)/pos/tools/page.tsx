import Link from "next/link";
import { ArrowLeft, Beaker, ClipboardCopy, ArrowRightLeft, Camera, Printer, FileText } from "lucide-react";

export default function ToolsHubPage() {
  return (
    <div className="min-h-full bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden">
        <header className="bg-bbc-primary text-white p-6 flex flex-col items-center relative">
          <Link href="/pos" className="absolute left-6 top-6 p-2 rounded-full hover:bg-white/20 transition">
            <ArrowLeft className="w-6 h-6" />
          </Link>
          <h1 className="text-2xl font-bold font-open-sauce">Mobile Tools</h1>
          <p className="opacity-80 text-sm mt-1">Device 1 User Features</p>
        </header>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link href="/pos/batch" className="group flex flex-col items-center text-center p-6 border-2 border-gray-100 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all">
            <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Beaker className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-gray-900 mb-1">Batch Production</h3>
            <p className="text-xs text-gray-500">Record production of semi-finished goods (e.g., Foam, Syrups) and auto-deduct raw materials.</p>
          </Link>

          <Link href="/pos/opname" className="group flex flex-col items-center text-center p-6 border-2 border-gray-100 rounded-xl hover:border-green-500 hover:bg-green-50 transition-all">
            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <ClipboardCopy className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-gray-900 mb-1">Stock Opname</h3>
            <p className="text-xs text-gray-500">Daily physical vs system stock checking.</p>
          </Link>

          <Link href="/pos/transfer" className="group flex flex-col items-center text-center p-6 border-2 border-gray-100 rounded-xl hover:border-orange-500 hover:bg-orange-50 transition-all">
            <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <ArrowRightLeft className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-gray-900 mb-1">Stock Transfer</h3>
            <p className="text-xs text-gray-500">Request or receive stock from warehouse.</p>
          </Link>

          <Link href="/pos/attendance" className="group flex flex-col items-center text-center p-6 border-2 border-gray-100 rounded-xl hover:border-purple-500 hover:bg-purple-50 transition-all">
            <div className="w-16 h-16 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Camera className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-gray-900 mb-1">Clock In/Out</h3>
            <p className="text-xs text-gray-500">Attendance with selfie and Geotag.</p>
          </Link>

          <Link href="/pos/print-settings" className="group flex flex-col items-center text-center p-6 border-2 border-gray-100 rounded-xl hover:border-teal-500 hover:bg-teal-50 transition-all">
            <div className="w-16 h-16 bg-teal-100 text-teal-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Printer className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-gray-900 mb-1">Print Settings</h3>
            <p className="text-xs text-gray-500">Configure receipt logo, header, and footer locally.</p>
          </Link>

          <Link href="/pos/transactions" className="group flex flex-col items-center text-center p-6 border-2 border-gray-100 rounded-xl hover:border-red-500 hover:bg-red-50 transition-all">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-gray-900 mb-1">Today's Transactions</h3>
            <p className="text-xs text-gray-500">View and void/refund transactions.</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
