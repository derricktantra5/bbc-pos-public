export default function BackofficeDashboard() {
    return (
        <div className="space-y-6">
            <header>
                <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Dashboard</h1>
                <p className="text-gray-600 mt-1">Welcome to BBC Micro-ERP Backoffice</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white bg-texture-light p-6 rounded-xl shadow-md border border-gray-300">
                    <h3 className="font-open-sauce font-bold text-gray-500 text-sm">Today&apos;s Revenue</h3>
                    <p className="text-2xl font-bold text-bbc-primary mt-2">Rp 0</p>
                </div>
                <div className="bg-white bg-texture-light p-6 rounded-xl shadow-md border border-gray-300">
                    <h3 className="font-open-sauce font-bold text-gray-500 text-sm">Low Stock Items</h3>
                    <p className="text-2xl font-bold text-red-600 mt-2">0</p>
                </div>
                <div className="bg-white bg-texture-light p-6 rounded-xl shadow-md border border-gray-300">
                    <h3 className="font-open-sauce font-bold text-gray-500 text-sm">Active Employees</h3>
                    <p className="text-2xl font-bold text-bbc-primary mt-2">2</p>
                </div>
            </div>
        </div>
    );
}
