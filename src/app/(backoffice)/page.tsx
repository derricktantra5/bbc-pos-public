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

    // 1. Total Asset Value = real stock × averageCost × unitsPerPkg (synced with /finance/assets page)
    const allStocks = await prisma.stock.findMany({
        where: { inventoryItem: { type: { in: ['INGREDIENT', 'SEMI_FINISHED'] }, deletedAt: null } },
        include: { inventoryItem: { select: { averageCost: true, unitsPerPkg: true } } },
    });
    const totalAssetValue = allStocks.reduce((sum, s) => {
        const val = s.quantity * (s.inventoryItem.averageCost || 0) * (s.inventoryItem.unitsPerPkg || 1);
        return sum + val;
    }, 0);

    // 2. Low Stock Items — fetch with names, respect minStock/bufferLimit, exclude SEMI_FINISHED
    const lowStockRaw = await prisma.stock.findMany({
        where: { quantity: { lt: 10 } },
        include: { inventoryItem: { select: { name: true, unit: true, minStock: true, type: true } } },
        orderBy: { quantity: "asc" },
    });
    const lowStockItems = lowStockRaw.filter(s =>
        s.inventoryItem.type !== "SEMI_FINISHED" &&
        s.quantity < (s.bufferLimit > 0 ? s.bufferLimit : (s.inventoryItem.minStock ?? 10))
    );
    const lowStockCount = lowStockItems.length;

    // 3. Transactions 
    const rawTransactions = await prisma.transaction.findMany({
        orderBy: { date: 'desc' },
        where: { 
            status: 'COMPLETED',
            ...dateFilter
        },
    });

    let salesTotal = 0;
    const paymentBreakdown: Record<string, number> = {};
    rawTransactions.forEach(t => {
        salesTotal += Number(t.totalGross);
        const method = String(t.paymentMethod);
        paymentBreakdown[method] = (paymentBreakdown[method] || 0) + Number(t.totalGross);
    });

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
                .card-details > summary { list-style: none; cursor: pointer; }
                .card-details > summary::-webkit-details-marker { display: none; }
                .card-details-toggle { transition: transform 0.2s; display: inline-block; }
                .card-details[open] .card-details-toggle { transform: rotate(180deg); }
            `}} />
            <DashboardHeader />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Asset Card */}
                <details className="card-details bg-white bg-texture-light rounded-xl shadow-md border border-gray-200 overflow-hidden group hover:shadow-lg transition-shadow">
                    <summary className="p-6 relative overflow-hidden">
                        <div className="absolute -right-6 -top-6 text-gray-100 group-hover:scale-110 transition-transform duration-500">
                            <Scale className="w-32 h-32 opacity-80" />
                        </div>
                        <div className="relative z-10">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-lg bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                                        <Building2 className="w-4 h-4" />
                                    </div>
                                    <h3 className="font-open-sauce font-bold text-gray-500 text-sm uppercase tracking-wider">Total Asset Value</h3>
                                </div>
                                <span className="card-details-toggle text-gray-400 text-xs">▼</span>
                            </div>
                            <p className="text-3xl font-black text-gray-800 mt-4">
                                Rp {totalAssetValue.toLocaleString("id-ID")}
                            </p>
                            <p className="text-xs text-green-600 font-bold mt-2 flex items-center gap-1">
                                <TrendingUp className="w-3 h-3" /> Stock Valuation
                            </p>
                        </div>
                    </summary>
                    <div className="px-6 pb-4 pt-0 border-t border-gray-100 space-y-1.5">
                        <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider pt-3 mb-2">Breakdown</p>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Inventory On-Hand</span>
                            <span className="font-semibold text-gray-800">Rp {totalAssetValue > 0 ? totalAssetValue.toLocaleString("id-ID") : "0"}</span>
                        </div>
                        <div className="flex justify-between text-xs text-gray-400 pt-1 border-t border-gray-100">
                            <span>qty × avgCost × unitsPerPkg</span>
                            <span>All locations</span>
                        </div>
                    </div>
                </details>

                {/* Low Stock Card */}
                <details className="card-details bg-white bg-texture-light rounded-xl shadow-md border border-gray-200 overflow-hidden group hover:shadow-lg transition-shadow">
                    <summary className="p-6 relative overflow-hidden">
                        <div className="absolute -right-6 -top-6 text-red-50 group-hover:scale-110 transition-transform duration-500">
                            <Package className="w-32 h-32 opacity-80" />
                        </div>
                        <div className="relative z-10">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                                        <Box className="w-4 h-4" />
                                    </div>
                                    <h3 className="font-open-sauce font-bold text-gray-500 text-sm uppercase tracking-wider">Low Stock Items</h3>
                                </div>
                                <span className="card-details-toggle text-gray-400 text-xs">▼</span>
                            </div>
                            <p className="text-3xl font-black text-gray-800 mt-4">{lowStockCount}</p>
                            <p className="text-xs text-red-500 font-bold mt-2 flex items-center gap-1">
                                <TrendingDown className="w-3 h-3" /> Requires Restock
                            </p>
                        </div>
                    </summary>
                    <div className="px-6 pb-4 pt-0 border-t border-gray-100">
                        <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider pt-3 mb-2">Items Needing Restock</p>
                        {lowStockItems.length === 0 ? (
                            <p className="text-xs text-green-600 font-semibold py-2">✓ All stock levels are healthy</p>
                        ) : (
                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                {lowStockItems.map(s => {
                                    const threshold = s.bufferLimit > 0 ? s.bufferLimit : (s.inventoryItem.minStock ?? 10);
                                    return (
                                        <div key={s.id} className="flex justify-between items-center text-sm py-1 border-b border-gray-50 last:border-0">
                                            <span className="text-gray-700 font-medium truncate max-w-[60%]">{s.inventoryItem.name}</span>
                                            <span className="text-xs font-bold text-red-500 shrink-0">
                                                {s.quantity} / {threshold} {s.inventoryItem.unit}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        <div className="flex justify-between text-xs text-gray-400 pt-2 mt-1 border-t border-gray-100">
                            <span>Below buffer / min stock</span>
                            <span>Go to Inventory to restock</span>
                        </div>
                    </div>
                </details>

                {/* Sales Card */}
                <details className="card-details bg-bbc-primary bg-texture-dark rounded-xl shadow-md border border-bbc-primary/50 overflow-hidden group hover:shadow-lg transition-shadow">
                    <summary className="p-6 relative overflow-hidden">
                        <div className="absolute -right-6 -top-6 text-white/5 group-hover:scale-110 transition-transform duration-500">
                            <LineChart className="w-32 h-32 opacity-80" />
                        </div>
                        <div className="relative z-10">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-lg bg-white/20 text-white flex items-center justify-center shrink-0">
                                        <BadgeDollarSign className="w-4 h-4" />
                                    </div>
                                    <h3 className="font-open-sauce font-bold text-white/70 text-sm uppercase tracking-wider">Total Sales Value</h3>
                                </div>
                                <span className="card-details-toggle text-white/40 text-xs">▼</span>
                            </div>
                            <p className="text-3xl font-black text-white mt-4">
                                Rp {salesTotal.toLocaleString("id-ID")}
                            </p>
                            <p className="text-xs text-white/50 font-medium mt-2">
                                {fromDate ? "Selected Range" : "Last 7 Days"} · {rawTransactions.length} transactions
                            </p>
                        </div>
                    </summary>
                    <div className="px-6 pb-4 pt-0 border-t border-white/10 space-y-1.5">
                        <p className="text-xs text-white/40 font-semibold uppercase tracking-wider pt-3 mb-2">By Payment Method</p>
                        {Object.entries(paymentBreakdown).length === 0 ? (
                            <p className="text-xs text-white/40 italic">No transactions in range</p>
                        ) : (
                            Object.entries(paymentBreakdown)
                                .sort((a, b) => b[1] - a[1])
                                .map(([method, amount]) => (
                                    <div key={method} className="flex justify-between text-sm">
                                        <span className="text-white/60">{method.replace('_', ' ')}</span>
                                        <span className="font-semibold text-white">Rp {amount.toLocaleString("id-ID")}</span>
                                    </div>
                                ))
                        )}
                    </div>
                </details>
            </div>

            <DashboardCharts
                salesData={realSalesDataOrdered}
                topItems={realTopItems}
                hourlyData={realHourlyData}
            />
        </div>
    );
}
