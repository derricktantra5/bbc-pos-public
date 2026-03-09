import Image from "next/image";

export default function PosTerminal() {
    return (
        <div className="h-full flex">
            {/* Product Grid Area */}
            <div className="flex-1 p-6 overflow-y-auto">
                <div className="mb-6 flex gap-2">
                    <button className="px-4 py-2 bg-bbc-primary text-white rounded-lg font-medium shadow-sm">All Items</button>
                    <button className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-50">Coffee</button>
                    <button className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-50">Non-Coffee</button>
                    <button className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-50">Pastry</button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {/* Dummy Product Cards */}
                    <div className="bg-white bg-texture-light p-4 rounded-xl border border-gray-300 shadow-md cursor-pointer hover:border-bbc-primary hover:shadow-lg transition-all active:scale-95 duration-150">
                        <div className="aspect-square bg-gray-100 rounded-lg mb-3"></div>
                        <h3 className="font-open-sauce font-bold text-gray-900 leading-tight">Iced Kopi Susu Aren</h3>
                        <p className="text-bbc-primary font-bold mt-1">Rp 20.000</p>
                    </div>

                    <div className="bg-white bg-texture-light p-4 rounded-xl border border-gray-300 shadow-md cursor-pointer hover:border-bbc-primary hover:shadow-lg transition-all active:scale-95 duration-150">
                        <div className="aspect-square bg-gray-100 rounded-lg mb-3"></div>
                        <h3 className="font-open-sauce font-bold text-gray-900 leading-tight">Caramel Macchiato</h3>
                        <p className="text-bbc-primary font-bold mt-1">Rp 25.000</p>
                    </div>
                </div>
            </div>

            {/* Cart / Checkout Area */}
            <div className="w-96 bg-white bg-texture-light border-l border-gray-300 flex flex-col shadow-[-10px_0_30px_-5px_rgba(0,0,0,0.15)] z-20">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                    <h2 className="font-bold text-lg">Current Order</h2>
                    <span className="text-xs font-bold bg-bbc-accent text-bbc-primary px-2 py-1 rounded-md">Order #001</span>
                </div>

                <div className="flex-1 p-4 flex items-center justify-center flex-col text-gray-400">
                    <Image src="/assets/images/mascot_logo_dark.png" alt="Empty Cart Mascot" width={64} height={64} className="mb-4 opacity-50" />
                    <p>Cart is empty</p>
                </div>

                {/* Checkout Footer */}
                <div className="p-4 bg-gray-50 bg-texture-light border-t border-gray-300 shadow-[0_-4px_15px_-3px_rgba(0,0,0,0.05)]">
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-gray-500 font-medium">Subtotal</span>
                        <span className="font-semibold text-gray-900">Rp 0</span>
                    </div>
                    <div className="flex justify-between items-center mb-4">
                        <span className="text-gray-500 font-medium">Tax & Fees</span>
                        <span className="font-semibold text-gray-900">Rp 0</span>
                    </div>
                    <div className="flex justify-between items-center mb-4 pt-4 border-t border-gray-200">
                        <span className="font-bold text-lg text-gray-900">Total</span>
                        <span className="font-bold text-2xl text-bbc-primary">Rp 0</span>
                    </div>
                    <button className="w-full py-4 bg-bbc-primary text-white rounded-xl font-bold text-lg shadow-md disabled:opacity-50 disabled:cursor-not-allowed">
                        Charge Rp 0
                    </button>
                </div>
            </div>
        </div>
    );
}
