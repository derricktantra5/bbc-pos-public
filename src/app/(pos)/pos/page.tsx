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
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm cursor-pointer hover:border-bbc-primary transition-colors active:scale-95 duration-150">
                        <div className="aspect-square bg-gray-100 rounded-lg mb-3"></div>
                        <h3 className="font-open-sauce font-bold text-gray-900 leading-tight">Iced Kopi Susu Aren</h3>
                        <p className="text-bbc-primary font-bold mt-1">Rp 20.000</p>
                    </div>

                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm cursor-pointer hover:border-bbc-primary transition-colors active:scale-95 duration-150">
                        <div className="aspect-square bg-gray-100 rounded-lg mb-3"></div>
                        <h3 className="font-open-sauce font-bold text-gray-900 leading-tight">Caramel Macchiato</h3>
                        <p className="text-bbc-primary font-bold mt-1">Rp 25.000</p>
                    </div>
                </div>
            </div>

            {/* Cart / Checkout Area */}
            <div className="w-96 bg-white border-l border-gray-200 flex flex-col shadow-[-4px_0_15px_-3px_rgba(0,0,0,0.05)] z-20">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                    <h2 className="font-bold text-lg">Current Order</h2>
                    <span className="text-xs font-bold bg-bbc-accent text-bbc-primary px-2 py-1 rounded-md">Order #001</span>
                </div>

                <div className="flex-1 p-4 flex items-center justify-center flex-col text-gray-400">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 mb-4 opacity-50">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
                    </svg>
                    <p>Cart is empty</p>
                </div>

                {/* Checkout Footer */}
                <div className="p-4 bg-gray-50 border-t border-gray-200">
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
