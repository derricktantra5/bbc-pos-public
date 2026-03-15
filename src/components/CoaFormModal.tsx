"use client";

import { useState, useEffect } from "react";
import { useAlert } from "@/components/ui/AlertContext";

type LedgerGroup = "OPERATIONAL" | "MARKETING" | "HR" | "ASSET";

export default function CoaFormModal({ isOpen, onClose, onSuccess, initialData }: any) {
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    ledgerGroup: "OPERATIONAL" as LedgerGroup,
    isActive: true
  });
  const [loading, setLoading] = useState(false);
  const { showAlert } = useAlert();

  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
    } else {
      setFormData({
        code: "",
        name: "",
        ledgerGroup: "OPERATIONAL",
        isActive: true
      });
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const url = initialData ? `/api/coa/${initialData.id}` : "/api/coa";
      const method = initialData ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });

      if (!res.ok) throw new Error("Failed to save");
      
      onSuccess();
      onClose();
    } catch (error) {
      console.error(error);
      showAlert("Error saving COA", { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white bg-texture-light border border-gray-300 rounded-xl shadow-lg w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-800">
            {initialData ? "Edit Account" : "Add New Account"}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Account Code
            </label>
            <input
              required
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary"
              placeholder="e.g. OP-01"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Account Name
            </label>
            <input
              required
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary"
              placeholder="e.g. Biaya Listrik"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Ledger Group
            </label>
            <select
              value={formData.ledgerGroup}
              onChange={(e) => setFormData({ ...formData, ledgerGroup: e.target.value as LedgerGroup })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary"
            >
              <option value="OPERATIONAL">OPERATIONAL (Opex)</option>
              <option value="MARKETING">MARKETING</option>
              <option value="HR">HR & Karyawan</option>
              <option value="ASSET">ASSET (Balance Sheet)</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Note: Assets do not reduce from standard Net Income directly.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="rounded text-bbc-primary focus:ring-bbc-primary"
            />
            <label htmlFor="isActive" className="text-sm text-gray-700">
              Active Account
            </label>
          </div>

          <div className="pt-4 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-bbc-primary text-white rounded-lg shadow-md active:scale-95 transition-all duration-150 transition-colors font-medium disabled:opacity-50"
            >
              {loading ? "Saving..." : "Save Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
