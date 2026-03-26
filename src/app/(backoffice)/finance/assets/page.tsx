"use client";

import { useState, useEffect } from "react";
import { Plus, Wallet, PiggyBank, RefreshCw } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

export default function AssetTrackingPage() {
  const { showAlert } = useAlert();
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form states
  const [amount, setAmount] = useState("");
  const [targetCoaId, setTargetCoaId] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchAssets = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/finance/assets");
      const data = await res.json();
      setAssets(data);
      if (data.length > 0 && !targetCoaId) {
          setTargetCoaId(data[0].id);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/finance/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            amount: Number(amount),
            targetCoaId,
            description
        }),
      });

      if (!res.ok) throw new Error("Failed to inject capital");
      
      setIsModalOpen(false);
      setAmount("");
      setDescription("");
      fetchAssets();
    } catch (err) {
      showAlert("Error injecting capital", { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const totalValue = assets.reduce((sum, a) => sum + (a.balance || 0), 0);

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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-bbc-primary to-bbc-primary/80 rounded-xl p-6 shadow-lg text-white">
            <div className="flex items-center gap-4 mb-4 text-white/80">
                <PiggyBank className="w-8 h-8" />
                <h2 className="text-lg font-semibold">Total Asset Value</h2>
            </div>
            <div className="text-4xl font-bold font-open-sauce">
                Rp {totalValue.toLocaleString('id-ID')}
            </div>
            <p className="text-sm mt-2 text-white/70">Sum of all ASSET + CASH ledgers</p>
        </div>
      </div>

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
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/50">
              {/* Group rows by ledger_group with a section header */}
              {(() => {
                const groups: Record<string, typeof assets> = {};
                assets.forEach(a => {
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
                      <td colSpan={3} className="px-6 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                        {groupLabels[g] || g}
                      </td>
                    </tr>,
                    ...rows.map((asset: any) => (
                      <tr key={asset.id} className="hover:bg-bbc-primary/5 transition-colors group">
                        <td className="px-6 py-4 text-sm text-gray-500 font-mono">{asset.code}</td>
                        <td className="px-6 py-4 font-medium text-gray-800 flex items-center gap-3">
                          <Wallet className="w-4 h-4 text-bbc-primary/50" />
                          {asset.name}
                        </td>
                        <td className={`px-6 py-4 font-semibold text-right font-mono ${asset.balance < 0 ? 'text-red-500' : 'text-gray-800'}`}>
                          Rp {(asset.balance || 0).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    )),
                  ];
                });
              })()}
              {assets.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-gray-500">
                    No ASSET accounts found. Check Chart of Accounts.
                  </td>
                </tr>
              )}
              {/* Total row */}
              {assets.length > 0 && (
                <tr className="bg-bbc-primary/10 border-t-2 border-bbc-primary/30">
                  <td className="px-6 py-4" />
                  <td className="px-6 py-4 font-bold text-gray-800 text-sm uppercase tracking-wide">Total Assets</td>
                  <td className="px-6 py-4 font-bold text-right text-bbc-primary font-mono text-lg">
                    Rp {totalValue.toLocaleString('id-ID')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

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