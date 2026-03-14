import { prisma } from "@/lib/prisma";
import DashboardCharts from "@/components/DashboardCharts";

export default async function BackofficeDashboard() {
    // 1. Grab Total Asset Warehouse Value from Ledger
    const assetLines = await prisma.journalLine.aggregate({
        _sum: { debit: true, credit: true },
        where: { coa: { code: { startsWith: '1' } } }
    });
    
    const assetDebit = Number(assetLines._sum.debit || 0);
    const assetCredit = Number(assetLines._sum.credit || 0);
    const totalAssetValue = assetDebit - assetCredit;

    // 2. Low Stock Items
    const lowStockCount = await prisma.stock.count({
        where: { quantity: { lt: 10 } }
    });

    // 3. Transactions 
    const rawTransactions = await prisma.transaction.findMany({
        take: 100,
        orderBy: { createdAt: 'desc' },
    });

    let salesTotal = 0;
    rawTransactions.forEach(t => { salesTotal += Number(t.totalGross); });

    const mockSalesData = [
        { date: 'Mon', total: 400 },
        { date: 'Tue', total: 300 },
        { date: 'Wed', total: 200 },
        { date: 'Thu', total: 278 },
        { date: 'Fri', total: 189 },
        { date: 'Sat', total: 239 },
        { date: 'Sun', total: 349 },
    ];
    const mockTopItems = [
        { name: 'Kopi Susu', qty: 120 },
        { name: 'Americano', qty: 98 },
        { name: 'Croissant', qty: 86 },
        { name: 'Latte', qty: 70 },
        { name: 'Matcha', qty: 65 },
    ];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Dashboard</h1>
                <p className="text-gray-600 mt-1">BBC Micro-ERP Operating Summary</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-xl shadow border border-gray-300">
                    <h3 className="font-open-sauce font-bold text-gray-500 text-sm">Total Asset Value (Ledger 1xxx)</h3>
                    <p className="text-2xl font-bold text-green-600 mt-2">
                        Rp {totalAssetValue.toLocaleString("id-ID")}
                    </p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow border border-gray-300">
                    <h3 className="font-open-sauce font-bold text-gray-500 text-sm">Low Stock Items</h3>
                    <p className="text-2xl font-bold text-red-600 mt-2">{lowStockCount}</p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow border border-gray-300">
                    <h3 className="font-open-sauce font-bold text-gray-500 text-sm">Total Sales Value (Recent)</h3>
                    <p className="text-2xl font-bold text-bbc-primary mt-2">
                        Rp {salesTotal.toLocaleString("id-ID")}
                    </p>
                </div>
            </div>

            <DashboardCharts salesData={mockSalesData} topItems={mockTopItems} />
        </div>
    );
}
