"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';

interface DashboardChartsProps {
    salesData: any[];
    topItems: any[];
    hourlyData?: any[];
}

export default function DashboardCharts({ salesData, topItems, hourlyData }: DashboardChartsProps) {
    return (
        <div className="space-y-6 mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
                    <h3 className="text-lg font-bold text-bbc-primary mb-4">Sales Last 7 Days</h3>
                    <div className="h-64 mt-4">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={salesData}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="date" />
                                <YAxis />
                                <Tooltip />
                                <Line type="monotone" dataKey="total" stroke="#00AEEF" activeDot={{ r: 8 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
                    <h3 className="text-lg font-bold text-bbc-primary mb-4">Top 5 Sold Items</h3>
                    <div className="h-64 mt-4">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={topItems} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis type="number" />
                                <YAxis dataKey="name" type="category" width={100} />
                                <Tooltip />
                                <Bar dataKey="qty" fill="#FDB813" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
                <h3 className="text-lg font-bold text-bbc-primary mb-4">Busiest Hours (Heatmap / Volume)</h3>
                <div className="h-64 mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={hourlyData || [
                            { hour: '07:00', orders: 5 },
                            { hour: '08:00', orders: 15 },
                            { hour: '09:00', orders: 25 },
                            { hour: '10:00', orders: 12 },
                            { hour: '11:00', orders: 10 },
                            { hour: '12:00', orders: 30 },
                            { hour: '13:00', orders: 35 },
                            { hour: '14:00', orders: 20 },
                            { hour: '15:00', orders: 18 },
                            { hour: '16:00', orders: 22 },
                            { hour: '17:00', orders: 40 },
                            { hour: '18:00', orders: 45 },
                            { hour: '19:00', orders: 55 },
                            { hour: '20:00', orders: 50 },
                            { hour: '21:00', orders: 30 },
                            { hour: '22:00', orders: 15 },
                        ]}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="hour" />
                            <YAxis />
                            <Tooltip />
                            <Bar dataKey="orders" fill="#00AEEF" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
