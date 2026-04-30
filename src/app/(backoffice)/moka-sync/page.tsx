"use client";

import { useState, useEffect } from "react";
import { RefreshCw, AlertTriangle, CheckCircle2, XCircle, Package, Loader2, History, ChevronDown, ChevronUp, Activity } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";
import { format } from "date-fns";

type SyncStatus = {
    lastSyncedAt: string | null;
    lastSyncRefId: string | null;
    hoursSinceLastSync: number | null;
    health: "healthy" | "stale" | "critical" | "unknown";
    last24h: { syncRuns: number; itemsDeducted: number; cogsDeducted: number };
};

function SyncStatusCard() {
    const [status, setStatus] = useState<SyncStatus | null>(null);

    useEffect(() => {
        const load = () => {
            fetch("/api/moka/sync-status")
                .then(r => r.ok ? r.json() : null)
                .then(setStatus)
                .catch(() => {});
        };
        load();
        const interval = setInterval(load, 60000); // refresh every 60s
        return () => clearInterval(interval);
    }, []);

    if (!status) return null;

    const tone = {
        healthy: { bg: "bg-green-50", border: "border-green-200", dot: "bg-green-500", text: "text-green-700", label: "Sehat" },
        stale: { bg: "bg-yellow-50", border: "border-yellow-200", dot: "bg-yellow-500", text: "text-yellow-700", label: "Perlu cek" },
        critical: { bg: "bg-red-50", border: "border-red-200", dot: "bg-red-500", text: "text-red-700", label: "Kritis" },
        unknown: { bg: "bg-gray-50", border: "border-gray-200", dot: "bg-gray-400", text: "text-gray-700", label: "Belum ada sync" },
    }[status.health];

    const lastSyncDisplay = status.lastSyncedAt
        ? format(new Date(status.lastSyncedAt), "d MMM yyyy, HH:mm")
        : "—";
    const hoursDisplay = status.hoursSinceLastSync !== null
        ? status.hoursSinceLastSync < 1
            ? `${Math.round(status.hoursSinceLastSync * 60)} menit lalu`
            : `${status.hoursSinceLastSync} jam lalu`
        : "—";

    return (
        <div className={`${tone.bg} ${tone.border} border rounded-2xl p-5`}>
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-bbc-primary" />
                    <h2 className="font-bold text-bbc-primary">Status Auto-Sync</h2>
                </div>
                <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${tone.dot}`}></span>
                    <span className={`text-xs font-bold ${tone.text}`}>{tone.label}</span>
                </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div>
                    <p className="text-xs text-gray-500">Sync terakhir</p>
                    <p className="font-bold text-gray-900 mt-0.5">{lastSyncDisplay}</p>
                    <p className="text-xs text-gray-600">{hoursDisplay}</p>
                </div>
                <div>
                    <p className="text-xs text-gray-500">Sync runs (24j)</p>
                    <p className="font-bold text-gray-900 mt-0.5">{status.last24h.syncRuns}</p>
                </div>
                <div>
                    <p className="text-xs text-gray-500">Item deducted (24j)</p>
                    <p className="font-bold text-gray-900 mt-0.5">{status.last24h.itemsDeducted}</p>
                </div>
                <div>
                    <p className="text-xs text-gray-500">COGS (24j)</p>
                    <p className="font-bold text-gray-900 mt-0.5">Rp {status.last24h.cogsDeducted.toLocaleString("id-ID")}</p>
                </div>
            </div>
            <p className="text-xs text-gray-500 mt-3">
                Auto-sync jalan otomatis setiap submit opname. Tombol manual di bawah untuk backfill / force refresh tanggal tertentu.
            </p>
        </div>
    );
}

type SyncResult = {
    message: string;
    transactionCount: number;
    syncedItems: { mokaName: string; bbcProduct: string; quantity: number }[];
    unmappedItems: { name: string; quantity: number }[];
    deductions: {
        item: string;
        type: string;
        recipeQty: number;
        unit: string;
        stockDeducted: number;
        stockUnit: string;
        newBalance: number;
    }[];
    skippedSupplies: string[];
};

type SyncHistoryItem = {
    date: string;
    referenceId: string;
    description: string;
    revenue: number;
    cogs: number;
    itemCount: number;
};

export default function MokaSyncPage() {
    const { showAlert } = useAlert();
    const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<SyncResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [history, setHistory] = useState<SyncHistoryItem[]>([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [expandedHistory, setExpandedHistory] = useState<string | null>(null);
    const [historyDetails, setHistoryDetails] = useState<Record<string, any[]>>({});

    const fetchHistory = async () => {
        setHistoryLoading(true);
        try {
            const res = await fetch("/api/moka/sync-history");
            if (res.ok) setHistory(await res.json());
        } catch { /* ignore */ } finally { setHistoryLoading(false); }
    };

    useEffect(() => { fetchHistory(); }, []);

    const handleSync = async () => {
        setLoading(true);
        setError(null);
        setResult(null);

        try {
            const res = await fetch("/api/moka/sync-sales", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ startDate: date, endDate: date }),
            });

            const data = await res.json();

            if (!res.ok) {
                if (data.alreadySynced) {
                    setError(data.error);
                } else {
                    throw new Error(data.error || "Gagal sync");
                }
                return;
            }

            setResult(data);
            showAlert(`Sync berhasil: ${data.transactionCount} transaksi, ${data.deductions?.length || 0} bahan dipotong.`, { type: "success" });
            fetchHistory();
        } catch (e: any) {
            setError(e.message);
            showAlert(e.message, { type: "error" });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary flex items-center gap-3">
                    <RefreshCw className="w-8 h-8" />
                    Moka POS Sync
                </h1>
                <p className="text-gray-500 text-sm mt-1">
                    Tarik data penjualan dari Moka POS dan potong bahan baku otomatis berdasarkan resep.
                </p>
            </div>

            {/* Auto-Sync Health Status */}
            <SyncStatusCard />

            {/* Sync Controls */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex flex-col sm:flex-row items-end gap-4">
                <div className="flex-1 w-full">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Tanggal Penjualan</label>
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                    />
                </div>
                <button
                    onClick={handleSync}
                    disabled={loading || !date}
                    className="flex items-center gap-2 px-6 py-2.5 bg-bbc-primary text-white rounded-xl font-bold text-sm shadow-md hover:bg-bbc-primary/90 active:scale-95 transition-all disabled:opacity-50 w-full sm:w-auto justify-center"
                >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    {loading ? "Syncing..." : "Sync Penjualan"}
                </button>
            </div>

            {/* Error */}
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-start gap-3">
                    <XCircle className="w-5 h-5 mt-0.5 shrink-0" />
                    <div>
                        <p className="font-bold text-sm">Sync Gagal</p>
                        <p className="text-sm mt-0.5">{error}</p>
                    </div>
                </div>
            )}

            {/* Results */}
            {result && (
                <div className="space-y-4">
                    {/* Summary */}
                    <div className="bg-green-50 border border-green-200 text-green-800 p-4 rounded-xl flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" />
                        <div>
                            <p className="font-bold text-sm">{result.message}</p>
                            <p className="text-sm mt-0.5">
                                {result.transactionCount} transaksi · {result.syncedItems.length} produk dikenali · {result.deductions.length} bahan dipotong
                            </p>
                        </div>
                    </div>

                    {/* Unmapped Items Warning */}
                    {result.unmappedItems.length > 0 && (
                        <div className="bg-orange-50 border border-orange-200 text-orange-800 p-4 rounded-xl">
                            <div className="flex items-center gap-2 mb-2">
                                <AlertTriangle className="w-5 h-5" />
                                <p className="font-bold text-sm">Produk Tidak Dikenali ({result.unmappedItems.length})</p>
                            </div>
                            <p className="text-xs text-orange-600 mb-2">
                                Produk berikut ada di Moka tapi tidak cocok dengan nama produk di BBC POS. Bahan tidak dipotong.
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {result.unmappedItems.map((item, i) => (
                                    <span key={i} className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full font-medium">
                                        {item.name} (×{item.quantity})
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Skipped Supplies */}
                    {result.skippedSupplies.length > 0 && (
                        <div className="bg-gray-50 border border-gray-200 text-gray-600 p-4 rounded-xl">
                            <p className="text-xs font-semibold mb-1">Supply di-skip (operational cost):</p>
                            <p className="text-xs">{result.skippedSupplies.join(", ")}</p>
                        </div>
                    )}

                    {/* Synced Products */}
                    {result.syncedItems.length > 0 && (
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                                <h3 className="font-bold text-gray-800 text-sm">Produk Terjual ({result.syncedItems.length})</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-left px-4 py-2 font-semibold text-gray-600">Nama di Moka</th>
                                            <th className="text-left px-4 py-2 font-semibold text-gray-600">BBC POS</th>
                                            <th className="text-right px-4 py-2 font-semibold text-gray-600">Qty</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {result.syncedItems.map((item, i) => (
                                            <tr key={i} className="hover:bg-gray-50">
                                                <td className="px-4 py-2 text-gray-700">{item.mokaName}</td>
                                                <td className="px-4 py-2 font-medium text-gray-900">{item.bbcProduct}</td>
                                                <td className="px-4 py-2 text-right font-bold text-gray-900">{item.quantity}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Deductions */}
                    {result.deductions.length > 0 && (
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
                                <Package className="w-4 h-4 text-bbc-primary" />
                                <h3 className="font-bold text-gray-800 text-sm">Potongan Bahan ({result.deductions.length})</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-left px-4 py-2 font-semibold text-gray-600">Bahan</th>
                                            <th className="text-center px-4 py-2 font-semibold text-gray-600">Tipe</th>
                                            <th className="text-right px-4 py-2 font-semibold text-gray-600">Resep Total</th>
                                            <th className="text-right px-4 py-2 font-semibold text-gray-600">Dipotong</th>
                                            <th className="text-right px-4 py-2 font-semibold text-gray-600">Sisa Stok</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {result.deductions.map((d, i) => (
                                            <tr key={i} className={`hover:bg-gray-50 ${d.newBalance < 0 ? "bg-red-50" : ""}`}>
                                                <td className="px-4 py-2 font-medium text-gray-900">{d.item}</td>
                                                <td className="px-4 py-2 text-center">
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                        d.type === "SEMI_FINISHED" ? "bg-purple-100 text-purple-700" :
                                                        d.type === "INGREDIENT" ? "bg-blue-100 text-blue-700" :
                                                        "bg-gray-100 text-gray-600"
                                                    }`}>{d.type}</span>
                                                </td>
                                                <td className="px-4 py-2 text-right text-gray-700">{d.recipeQty}</td>
                                                <td className="px-4 py-2 text-right font-bold text-red-600">-{d.stockDeducted} {d.stockUnit}</td>
                                                <td className={`px-4 py-2 text-right font-bold ${d.newBalance < 0 ? "text-red-600" : "text-gray-900"}`}>
                                                    {d.newBalance} {d.stockUnit}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Sync History */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                    <History className="w-5 h-5 text-bbc-primary" />
                    <h2 className="font-bold text-gray-900">Riwayat Sync</h2>
                    <span className="text-xs text-gray-500 ml-auto">{history.length} hari</span>
                </div>
                {historyLoading ? (
                    <div className="p-8 text-center text-gray-400 text-sm">Memuat riwayat...</div>
                ) : history.length === 0 ? (
                    <div className="p-8 text-center text-gray-400 text-sm">Belum ada sync.</div>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {history.map(h => (
                            <div key={h.referenceId} className="hover:bg-gray-50 transition-colors">
                                <button
                                    onClick={() => setExpandedHistory(expandedHistory === h.referenceId ? null : h.referenceId)}
                                    className="w-full px-5 py-3 flex items-center justify-between text-left"
                                >
                                    <div>
                                        <p className="font-bold text-gray-900 text-sm">{format(new Date(h.date), "dd MMM yyyy (EEEE)")}</p>
                                        <p className="text-xs text-gray-500 mt-0.5">{h.description}</p>
                                    </div>
                                    <div className="flex items-center gap-4 shrink-0">
                                        <div className="text-right">
                                            <p className="text-sm font-bold text-green-600">Rp {Math.round(h.revenue).toLocaleString("id-ID")}</p>
                                            {h.cogs > 0 && <p className="text-[10px] text-gray-500">COGS: Rp {Math.round(h.cogs).toLocaleString("id-ID")}</p>}
                                        </div>
                                        <div className="text-right">
                                            <span className="text-xs font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{h.itemCount} items</span>
                                        </div>
                                        {expandedHistory === h.referenceId ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                                    </div>
                                </button>
                                {expandedHistory === h.referenceId && (
                                    <div className="px-5 pb-4">
                                        <SyncDetailTable referenceId={h.referenceId} details={historyDetails} setDetails={setHistoryDetails} />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function SyncDetailTable({ referenceId, details, setDetails }: { referenceId: string; details: Record<string, any[]>; setDetails: (d: Record<string, any[]>) => void }) {
    const [loading, setLoading] = useState(!details[referenceId]);

    useEffect(() => {
        if (details[referenceId]) return;
        setLoading(true);
        fetch(`/api/moka/sync-history/${encodeURIComponent(referenceId)}`)
            .then(r => r.json())
            .then(data => {
                setDetails({ ...details, [referenceId]: data });
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [referenceId]);

    const items = details[referenceId] || [];

    if (loading) return <div className="text-center text-gray-400 text-xs py-4">Memuat detail...</div>;

    return (
        <div className="bg-gray-50 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
                <thead className="bg-gray-100">
                    <tr>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Bahan</th>
                        <th className="text-right px-3 py-2 font-semibold text-gray-600">Dipotong</th>
                        <th className="text-right px-3 py-2 font-semibold text-gray-600">Sisa</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {items.map((item: any, i: number) => (
                        <tr key={i} className={item.balance < 0 ? "bg-red-50" : ""}>
                            <td className="px-3 py-1.5 font-medium text-gray-900">{item.name}</td>
                            <td className="px-3 py-1.5 text-right text-red-600 font-bold">{Math.round(Math.abs(item.quantityChange) * 100) / 100} {item.unit}</td>
                            <td className={`px-3 py-1.5 text-right font-bold ${item.balance < 0 ? "text-red-600" : "text-gray-700"}`}>{Math.round(item.balance * 100) / 100}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
