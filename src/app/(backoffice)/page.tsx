import { prisma } from "@/lib/prisma";
import DashboardCharts from "@/components/DashboardCharts";
import DashboardHeader from "@/components/DashboardHeader";
import { Scale, Package, LineChart, Building2, Box, BadgeDollarSign, TrendingUp, TrendingDown } from "lucide-react";

export default async function BackofficeDashboard({
    searchParams,
}: {
    searchParams: { from?: string; to?: string };
}) {
    // Parse YYYY-MM-DD as WIB (UTC+7) to avoid UTC midnight shifting the date
    const parseWIB = (s: string) => {
        const [y, m, d] = s.split('-').map(Number);
        return new Date(y, m - 1, d); // local time (server is UTC, but date field stores WIB dates)
    };
    const fromDate = searchParams.from ? parseWIB(searchParams.from) : undefined;
    const toDate = searchParams.to ? parseWIB(searchParams.to) : undefined;

    // Filters that depend on the selected date
    // NOTE: use `date` field (actual transaction date), NOT `createdAt` (DB insert time)
    const dateFilter: any = {};
    if (fromDate || toDate) {
        dateFilter.date = {};
        if (fromDate) {
            const start = new Date(fromDate);
            start.setHours(0, 0, 0, 0);
            dateFilter.date.gte = start;
        }
        if (toDate) {
            const end = new Date(toDate);
            end.setHours(23, 59, 59, 999);
            dateFilter.date.lte = end;
        }
    }

    // 1. Grab Total Asset Value from Ledger (CASH + ASSET ledger groups)
    const assetLines = await prisma.journalLine.aggregate({
        _sum: { debit: true, credit: true },
        where: { 
            coa: { ledgerGroup: { in: ['CASH', 'ASSET'] } },
            ...(toDate ? { journalEntry: { createdAt: { lte: toDate } } } : {})
        }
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
        orderBy: { date: 'desc' },
        where: { 
            status: 'COMPLETED',
            ...dateFilter
        },
    });

    let salesTotal = 0;
    rawTransactions.forEach(t => { salesTotal += Number(t.totalGross); });

    // 4. Calculate Sales Data
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const realSalesDataOrdered = [];

    if (fromDate && toDate) {
        const salesMap: Record<string, number> = {};
        let current = new Date(fromDate);
        current.setHours(0,0,0,0);
        
        while (current <= toDate) {
            const dayStr = `${current.getDate()}/${current.getMonth()+1}`;
            salesMap[dayStr] = 0;
            realSalesDataOrdered.push({ date: dayStr, total: 0 });
            current.setDate(current.getDate() + 1);
        }

        rawTransactions.forEach(t => {
            const dayStr = `${t.date.getDate()}/${t.date.getMonth()+1}`;
            if (salesMap[dayStr] !== undefined) {
                 salesMap[dayStr] += Number(t.totalGross);
            }
        });

        realSalesDataOrdered.forEach(item => {
            item.total = salesMap[item.date];
        });
    } else {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        const weeklyTx = await prisma.transaction.findMany({
            where: { date: { gte: sevenDaysAgo }, status: 'COMPLETED' },
            select: { date: true, totalGross: true }
        });

        const salesMap: Record<string, number> = {};
        for(let i = 0; i < 7; i++) {
            const d = new Date(sevenDaysAgo);
            d.setDate(d.getDate() + i);
            const dayStr = days[d.getDay()];
            salesMap[dayStr] = 0;
            realSalesDataOrdered.push({ date: dayStr, total: 0 });
        }

        weeklyTx.forEach(t => {
            const dayStr = days[t.date.getDay()];
            if (salesMap[dayStr] !== undefined) {
                 salesMap[dayStr] += Number(t.totalGross);
            }
        });

        realSalesDataOrdered.forEach(item => {
            item.total = salesMap[item.date];
        });
    }

    // 5. Calculate Top 5 Sold Items
    const topItemsAgg = await prisma.transactionItem.groupBy({
        by: ['productId'],
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        where: { 
            transaction: { 
                status: 'COMPLETED',
                ...dateFilter
            } 
        },
        take: 5
    });

    const productIds = topItemsAgg.map(t => t.productId);
    const products = await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true }
    });

    const realTopItems = topItemsAgg.map(agg => {
        const p = products.find(p => p.id === agg.productId);
        return {
            name: p ? p.name : 'Unknown Product',
            qty: agg._sum?.quantity || 0
        };
    });

    // 6. Calculate Busiest Hours mapping throughout the period
    const hoursMap: Record<string, number> = {};
    for (let i = 7; i <= 22; i++) {
        const hrStr = i.toString().padStart(2, '0') + ':00';
        hoursMap[hrStr] = 0;
    }

    rawTransactions.forEach(t => {
        const hrStr = t.date.getHours().toString().padStart(2, '0') + ':00';
        if (hoursMap[hrStr] !== undefined) {
            hoursMap[hrStr]++;
        } else {
            hoursMap[hrStr] = 1;
        }
    });

    const realHourlyData = Object.keys(hoursMap).sort().map(hour => ({
        hour,
        orders: hoursMap[hour]
    }));

    return (
        <div className="space-y-6">
            <style dangerouslySetInnerHTML={{ __html: `
                details > summary { cursor: pointer; list-style: none; }
                details > summary::-webkit-details-marker { display: none; }
                details > summary::before { content: "\\25B6"; display: inline-block; margin-right: 8px; font-size: 10px; transition: transform 0.2s; }
                details[open] > summary::before { transform: rotate(90deg); }
            `}} />
            <DashboardHeader />

            <details open>
                <summary className="font-bold text-lg text-gray-800 mb-4 select-none">Key Metrics</summary>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white bg-texture-light p-6 rounded-xl shadow-md border border-gray-200 relative overflow-hidden group hover:shadow-lg transition-shadow">
                    <div className="absolute -right-6 -top-6 text-gray-100 group-hover:scale-110 transition-transform duration-500">
                        <Scale className="w-32 h-32 opacity-80" />
                    </div>
                    <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-8 h-8 rounded-lg bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                                <Building2 className="w-4 h-4" />
                            </div>
                            <h3 className="font-open-sauce font-bold text-gray-500 text-sm uppercase tracking-wider">Total Asset Value</h3>
                        </div>
                        <p className="text-3xl font-black text-gray-800 mt-4">
                            Rp {totalAssetValue.toLocaleString("id-ID")}
                        </p>
                        <p className="text-xs text-green-600 font-bold mt-2 flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" /> Ledger 1xxx Data
                        </p>
                    </div>
                </div>

                <div className="bg-white bg-texture-light p-6 rounded-xl shadow-md border border-gray-200 relative overflow-hidden group hover:shadow-lg transition-shadow">
                    <div className="absolute -right-6 -top-6 text-red-50 group-hover:scale-110 transition-transform duration-500">
                        <Package className="w-32 h-32 opacity-80" />
                    </div>
                    <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                                <Box className="w-4 h-4" />
                            </div>
                            <h3 className="font-open-sauce font-bold text-gray-500 text-sm uppercase tracking-wider">Low Stock Items</h3>
                        </div>
                        <p className="text-3xl font-black text-gray-800 mt-4">{lowStockCount}</p>
                        <p className="text-xs text-red-500 font-bold mt-2 flex items-center gap-1">
                            <TrendingDown className="w-3 h-3" /> Requires Restock
                        </p>
                    </div>
                </div>

                <div className="bg-bbc-primary bg-texture-dark p-6 rounded-xl shadow-md border border-bbc-primary/50 relative overflow-hidden group hover:shadow-lg transition-shadow">
                    <div className="absolute -right-6 -top-6 text-white/5 group-hover:scale-110 transition-transform duration-500">
                        <LineChart className="w-32 h-32 opacity-80" />
                    </div>
                    <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-8 h-8 rounded-lg bg-white/20 text-white flex items-center justify-center shrink-0">
                                <BadgeDollarSign className="w-4 h-4" />
                            </div>
                            <h3 className="font-open-sauce font-bold text-white/70 text-sm uppercase tracking-wider">Total Sales Value</h3>
                        </div>
                        <p className="text-3xl font-black text-white mt-4">
                            Rp {salesTotal.toLocaleString("id-ID")}
                        </p>
                        <p className="text-xs text-white/50 font-medium mt-2">
                            {fromDate ? "Selected Range" : "Last 7 Days"}
                        </p>
                    </div>
                </div>
            </div>

            </details>

            <details open>
                <summary className="font-bold text-lg text-gray-800 mb-4 select-none">Charts & Analytics</summary>
                <DashboardCharts
                    salesData={realSalesDataOrdered}
                    topItems={realTopItems}
                    hourlyData={realHourlyData}
                />
            </details>
        </div>
    );
}
