"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, AreaChart, Area } from 'recharts';

interface DashboardChartsProps {
    salesData: any[];
    topItems: any[];
    hourlyData?: any[];
}

// Custom Tooltip for BBC Branding
const CustomTooltip = ({ active, payload, label, valuePrefix = "Rp " }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-bbc-primary text-white p-3 rounded-lg shadow-xl border border-white/20">
                <p className="font-bold text-sm mb-1">{label}</p>
                <p className="text-[#FDB813] font-black text-lg">
                    {valuePrefix}{payload[0].value.toLocaleString("id-ID")}
                </p>
            </div>
        );
    }
    return null;
};

const CustomItemTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-bbc-primary text-white p-3 rounded-lg shadow-xl border border-white/20">
                <p className="font-bold text-sm mb-1">{label}</p>
                <p className="text-white font-black text-lg">
                    {payload[0].value.toLocaleString("id-ID")} <span className="text-[#FDB813] text-sm">Qty</span>
                </p>
            </div>
        );
    }
    return null;
};

export default function DashboardCharts({ salesData, topItems, hourlyData }: DashboardChartsProps) {
    return (
        <div className="space-y-6 mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white bg-texture-light p-6 rounded-xl shadow-md border border-gray-200">
                    <h3 className="text-lg font-black text-bbc-primary mb-1 uppercase tracking-wide">Sales Velocity</h3>
                    <p className="text-sm text-gray-500 mb-6 font-medium">Revenue trajectory over time</p>
                    <div className="h-72 mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={salesData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#00AEEF" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#00AEEF" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#6B7280', fontSize: 12}} dy={10} />
                                <YAxis 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{fill: '#6B7280', fontSize: 12}} 
                                    tickFormatter={(val) => `Rp ${(val/1000)}k`} 
                                />
                                <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#00AEEF', strokeWidth: 1, strokeDasharray: '4 4' }} />
                                <Area type="monotone" dataKey="total" stroke="#00AEEF" strokeWidth={4} fillOpacity={1} fill="url(#colorSales)" activeDot={{ r: 8, strokeWidth: 0, fill: '#00AEEF' }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white bg-texture-light p-6 rounded-xl shadow-md border border-gray-200">
                    <h3 className="text-lg font-black text-bbc-primary mb-1 uppercase tracking-wide">Top Sellers</h3>
                    <p className="text-sm text-gray-500 mb-6 font-medium">Most popular items by volume</p>
                    <div className="h-72 mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={topItems} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                                <XAxis type="number" axisLine={false} tickLine={false} tick={{fill: '#6B7280', fontSize: 12}} />
                                <YAxis dataKey="name" type="category" width={110} axisLine={false} tickLine={false} tick={{fill: '#4B5563', fontSize: 12, fontWeight: 600}} />
                                <Tooltip content={<CustomItemTooltip />} cursor={{fill: 'rgba(0, 0, 0, 0.05)'}} />
                                <Bar dataKey="qty" fill="#FDB813" radius={[0, 6, 6, 0]} barSize={24} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            <div className="bg-bbc-primary bg-texture-dark p-6 rounded-xl shadow-md border border-bbc-primary/50 relative overflow-hidden">
                <div className="relative z-10">
                    <h3 className="text-lg font-black text-white mb-1 uppercase tracking-wide">Busiest Hours</h3>
                    <p className="text-sm text-white/60 mb-6 font-medium">Transaction volume by time of day</p>
                    <div className="h-72 mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={hourlyData || []} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff20" />
                                <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{fill: '#ffffff80', fontSize: 12}} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{fill: '#ffffff80', fontSize: 12}} />
                                <Tooltip content={<CustomItemTooltip />} cursor={{fill: '#ffffff10'}} />
                                <Bar dataKey="orders" fill="#00AEEF" radius={[4, 4, 0, 0]} maxBarSize={40} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    );
}
