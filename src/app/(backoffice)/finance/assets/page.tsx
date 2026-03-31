"use client";

import { useState, useEffect } from "react";
import { Plus, Wallet, PiggyBank, RefreshCw, Search, Package, AlertTriangle, Clock, ChevronDown, ChevronUp } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

interface InventoryItem {
  name: string;
  unit: string;
  cafeQty: number;
  whQty: number;
  totalQty: number;
  value: number;
}

interface InventoryValuation {
  total: number;
  items: InventoryItem[];
  excludedItems: string[];
  pendingCountItems: string[];
}

export default function AssetTrackingPage() {
  const { showAlert } = useAlert();
  const [assets, setAssets] = useState<any[]>([]);
  const [inventory, setInventory] = useState<InventoryValuation | null>(null);
  const [loading, setLoading] = useState(true);
  const [showInventoryList, setShowInventoryList] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Form states
  const [amount, setAmount] = useState("");
  const [targetCoaId, setTargetCoaId] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  // Depreciation
  const [showDepreciation, setShowDepreciation] = useState(false);
  const [usefulLifeYears, setUsefulLifeYears] = useState<Record<string, number>>({});

  const fetchAssets = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/finance/assets");
      const data = await res.json();
      setAssets(data.coas ?? []);
      setInventory(data.inventory ?? null);
      if (data.coas?.length > 0 && !targetCoaId) {
        setTargetCoaId(data.coas[0].id);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAssets(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/finance/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(amount), targetCoaId, description }),
      });
      if (!res.ok) throw new Error("Failed to inject capital");
      setIsModalOpen(false);
      setAmount("");
      setDescription("");
      fetchAssets();
    } catch {
      showAlert("Error injecting capital", { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const getDepreciation = (asset: any) => {
    if (!showDepreciation) return 0;
    const life = usefulLifeYears[asset.id];
    if (!life || life <= 0) return 0;
    return (asset.balance || 0) / life;
  };

  const totalDepreciation = showDepreciation
    ? assets.reduce((sum, a) => sum + getDepreciation(a), 0)
    : 0;
  const totalCoaValue = assets.reduce((sum, a) => sum + (a.balance || 0), 0) - totalDepreciation;
  const grandTotal  = totalCoaValue + (inventory?.total ?? 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Asset & Capital</h1>
          <p className="text-gray-600 mt-1">Track physical and non-physical asset values</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchAssets}
            disabled={loading}
            className="p-2 bg-white text-gray-600 border border-gray-200 rounded-lg shadow-sm hover:bg-gray-50 flex items-center justify-center transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg shadow-md active:scale-95 transition-all duration-150 font-medium flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Inject Capital (Modal Awal)</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Grand Total */}
        <div className="bg-gradient-to-br from-bbc-primary to-bbc-primary/80 rounded-xl p-6 shadow-lg text-white">
          <div className="flex items-center gap-4 mb-4 text-white/80">
            <PiggyBank className="w-8 h-8" />
            <h2 className="text-lg font-semibold">Total Asset Value</h2>
          </div>
          <div className="text-4xl font-bold font-open-sauce">
            Rp {grandTotal.toLocaleString('id-ID')}
          </div>
          <p className="text-sm mt-2 text-white/70">
            Ledger + Inventory on Hand
          </p>
        </div>

        {/* Inventory on Hand */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
          <button
            onClick={() => setShowInventoryList(v => !v)}
            className="w-full p-6 text-left flex items-center justify-between hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Package className="w-6 h-6 text-orange-500" />
              <div>
                <p className="text-sm font-semibold text-gray-700">Inventory on Hand</p>
                <p className="text-2xl font-bold text-orange-600 mt-0.5">
                  {inventory ? `Rp ${inventory.total.toLocaleString('id-ID')}` : '—'}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">qty × avg cost per item</p>
              </div>
            </div>
            {showInventoryList
              ? <ChevronUp className="w-5 h-5 text-gray-400 shrink-0" />
              : <ChevronDown className="w-5 h-5 text-gray-400 shrink-0" />}
          </button>

          {showInventoryList && inventory && (
            <div className="border-t border-gray-100 max-h-80 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 sticky top-0">
                  <tr className="text-gray-500 uppercase tracking-wider">
                    <th className="px-3 py-2 text-left font-semibold">Bahan</th>
                    <th className="px-2 py-2 text-right font-semibold">Cafe</th>
                    <th className="px-2 py-2 text-right font-semibold">Gudang</th>
                    <th className="px-3 py-2 text-right font-semibold">Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {inventory.items.map((item, i) => (
                    <tr key={i} className="hover:bg-orange-50/40 transition-colors">
                      <td className="px-3 py-1.5 font-medium text-gray-800 leading-tight">{item.name}</td>
                      <td className="px-2 py-1.5 text-right text-gray-600 whitespace-nowrap">{item.cafeQty}<span className="text-gray-400 ml-0.5">{item.unit}</span></td>
                      <td className="px-2 py-1.5 text-right text-gray-600 whitespace-nowrap">{item.whQty}<span className="text-gray-400 ml-0.5">{item.unit}</span></td>
                      <td className="px-3 py-1.5 text-right font-semibold text-gray-800 whitespace-nowrap">
                        {item.value >= 1_000_000
                          ? `${(item.value / 1_000_000).toFixed(1).replace('.', ',')}jt`
                          : `${Math.round(item.value / 1000)}rb`}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-orange-50 border-t border-orange-100 sticky bottom-0">
                  <tr>
                    <td colSpan={3} className="px-3 py-2 font-bold text-gray-700 uppercase">Total</td>
                    <td className="px-3 py-2 text-right font-bold text-orange-600 whitespace-nowrap">Rp {inventory.total.toLocaleString('id-ID')}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* Depreciation toggle */}
        <div className="bg-white rounded-xl p-6 shadow-lg border border-gray-200 flex flex-col justify-center">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showDepreciation}
              onChange={(e) => setShowDepreciation(e.target.checked)}
              className="w-5 h-5 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary"
            />
            <span className="text-sm font-bold text-gray-800">Hitung depresiasi</span>
          </label>
          <p className="text-xs text-gray-500 mt-2">
            Straight-line depreciation: Book Value / Useful Life (years). Set useful life per asset below.
          </p>
        </div>
      </div>

      {/* Inventory Notes */}
      {inventory && (inventory.excludedItems.length > 0 || inventory.pendingCountItems.length > 0) && (
        <div className="space-y-3">
          {inventory.excludedItems.length > 0 && (
            <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm">
              <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
              <div>
                <span className="font-semibold text-red-700">Tidak dihitung (avg cost = Rp 0): </span>
                <span className="text-red-600">{inventory.excludedItems.join(', ')}</span>
              </div>
            </div>
          )}
          {inventory.pendingCountItems.length > 0 && (
            <div className="flex items-start gap-3 bg-yellow-50 border border-yellow-200 rounded-xl px-5 py-4 text-sm">
              <Clock className="w-4 h-4 text-yellow-600 mt-0.5 shrink-0" />
              <div>
                <span className="font-semibold text-yellow-700">Stock count masih pending: </span>
                <span className="text-yellow-700">{inventory.pendingCountItems.join(', ')}</span>
                <span className="text-yellow-600"> — dihitung dengan qty 0 sementara.</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Search */}
      <div className="relative w-full max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="Cari aset, kode COA..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-bbc-primary/20 focus:border-bbc-primary bg-white"
        />
      </div>

      {/* COA Ledger Table */}
      <div className="bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-white/50 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Scanning ledgers...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/60 border-b border-gray-200/60 text-sm text-gray-600">
                <th className="px-6 py-4 font-semibold">COA Code</th>
                <th className="px-6 py-4 font-semibold">Asset Category</th>
                <th className="px-6 py-4 font-semibold text-right">Current Book Value</th>
                {showDepreciation && <th className="px-6 py-4 font-semibold text-center">Useful Life (yr)</th>}
                {showDepreciation && <th className="px-6 py-4 font-semibold text-right">Depr./Year</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/50">
              {(() => {
                const visibleAssets = searchQuery
                  ? assets.filter(a =>
                      a.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      a.code?.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                  : assets;
                const groups: Record<string, typeof assets> = {};
                visibleAssets.forEach(a => {
                  const g = a.ledgerGroup || 'ASSET';
                  if (!groups[g]) groups[g] = [];
                  groups[g].push(a);
                });
                const groupOrder = ['CASH', 'ASSET'];
                const groupLabels: Record<string, string> = { CASH: '💵 Cash & Bank', ASSET: '🏦 Fixed Assets' };
                return groupOrder.flatMap(g => {
                  const rows = groups[g];
                  if (!rows || rows.length === 0) return [];
                  return [
                    <tr key={`header-${g}`} className="bg-gray-50/80">
                      <td colSpan={showDepreciation ? 5 : 3} className="px-6 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                        {groupLabels[g] || g}
                      </td>
                    </tr>,
                    ...rows.map((asset: any) => {
                      const depr = getDepreciation(asset);
                      return (
                        <tr key={asset.id} className="hover:bg-bbc-primary/5 transition-colors group">
                          <td className="px-6 py-4 text-sm text-gray-500 font-mono">{asset.code}</td>
                          <td className="px-6 py-4 font-medium text-gray-800 flex items-center gap-3">
                            <Wallet className="w-4 h-4 text-bbc-primary/50" />
                            {asset.name}
                          </td>
                          <td className={`px-6 py-4 font-semibold text-right font-mono ${asset.balance < 0 ? 'text-red-500' : 'text-gray-800'}`}>
                            Rp {(asset.balance || 0).toLocaleString('id-ID')}
                          </td>
                          {showDepreciation && (
                            <td className="px-6 py-4 text-center">
                              <input
                                type="number"
                                min="1"
                                placeholder="—"
                                value={usefulLifeYears[asset.id] || ''}
                                onChange={(e) => setUsefulLifeYears(prev => ({ ...prev, [asset.id]: Number(e.target.value) || 0 }))}
                                className="w-20 border border-gray-200 rounded px-2 py-1 text-sm text-center focus:outline-none focus:border-bbc-primary"
                              />
                            </td>
                          )}
                          {showDepreciation && (
                            <td className="px-6 py-4 font-semibold text-right font-mono text-orange-600">
                              {depr > 0 ? `Rp ${Math.round(depr).toLocaleString('id-ID')}` : '—'}
                            </td>
                          )}
                        </tr>
                      );
                    }),
                  ];
                });
              })()}

              {/* Inventory on Hand row */}
              {inventory && !searchQuery && (
                <>
                  <tr className="bg-orange-50/80">
                    <td colSpan={showDepreciation ? 5 : 3} className="px-6 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                      📦 Inventory on Hand
                    </td>
                  </tr>
                  <tr className="hover:bg-orange-50/50 transition-colors">
                    <td className="px-6 py-4 text-sm text-gray-500 font-mono">INV</td>
                    <td className="px-6 py-4 font-medium text-gray-800 flex items-center gap-3">
                      <Package className="w-4 h-4 text-orange-400" />
                      <span>Stock Bahan Baku (qty × avg cost)</span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-right font-mono text-orange-600">
                      Rp {inventory.total.toLocaleString('id-ID')}
                    </td>
                    {showDepreciation && <td />}
                    {showDepreciation && <td className="px-6 py-4 text-right text-gray-400 text-sm">—</td>}
                  </tr>
                </>
              )}

              {assets.length === 0 && !inventory && (
                <tr>
                  <td colSpan={showDepreciation ? 5 : 3} className="px-6 py-8 text-center text-gray-500">
                    No ASSET accounts found. Check Chart of Accounts.
                  </td>
                </tr>
              )}

              {/* Grand Total row */}
              {(assets.length > 0 || inventory) && (
                <tr className="bg-bbc-primary/10 border-t-2 border-bbc-primary/30">
                  <td className="px-6 py-4" />
                  <td className="px-6 py-4 font-bold text-gray-800 text-sm uppercase tracking-wide">
                    Total Assets{showDepreciation && totalDepreciation > 0 ? ' (after depreciation)' : ''}
                  </td>
                  <td className="px-6 py-4 font-bold text-right text-bbc-primary font-mono text-lg">
                    Rp {grandTotal.toLocaleString('id-ID')}
                  </td>
                  {showDepreciation && <td className="px-6 py-4" />}
                  {showDepreciation && (
                    <td className="px-6 py-4 font-bold text-right text-orange-600 font-mono">
                      {totalDepreciation > 0 ? `Rp ${Math.round(totalDepreciation).toLocaleString('id-ID')}` : '—'}
                    </td>
                  )}
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Capital Injection Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
              <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <Plus className="w-5 h-5 text-green-600" />
                Inject Initial Capital
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-6">
              <form id="capital-form" onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Target Asset Account</label>
                  <select
                    required
                    value={targetCoaId}
                    onChange={(e) => setTargetCoaId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary bg-white"
                  >
                    {assets.map(a => (
                      <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">Select where the capital is flowing into (e.g. Bank/Asset)</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount (Rp)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary font-mono text-lg"
                    placeholder="e.g. 50000000"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description / Memo</label>
                  <textarea
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary"
                    placeholder="e.g. Injection from Founder A"
                    rows={3}
                  />
                </div>
              </form>
              <div className="mt-6 bg-blue-50 text-blue-800 p-4 rounded-lg text-sm border border-blue-100/50">
                <span className="font-semibold block mb-1">Double-Entry Preview:</span>
                <ul className="list-disc pl-5 opacity-80 space-y-1">
                  <li>Debit: Selected Asset (+Rp {Number(amount || 0).toLocaleString('id-ID')})</li>
                  <li>Credit: EQ-01 Modal Awal (+Rp {Number(amount || 0).toLocaleString('id-ID')})</li>
                </ul>
              </div>
            </div>
            <div className="p-4 border-t border-gray-200 flex justify-end space-x-3 bg-gray-50">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="capital-form"
                disabled={saving}
                className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg shadow-md active:scale-95 transition-all duration-150 font-medium disabled:opacity-50"
              >
                {saving ? "Processing..." : "Confirm Injection"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
