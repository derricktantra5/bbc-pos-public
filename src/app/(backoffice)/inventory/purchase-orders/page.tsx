"use client";

import React, { useState, useEffect } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, CheckCircle, Clock, PackageSearch, Search, Download, Pencil, X, ArrowRightLeft } from "lucide-react";
import PurchaseOrderFormModal from "@/components/PurchaseOrderFormModal";
import ReceivePOModal from "@/components/ReceivePOModal";
import { useAlert } from "@/components/ui/AlertContext";

export default function PurchaseOrdersPage() {
  const [pos, setPos] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [selectedPO, setSelectedPO] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedPO, setExpandedPO] = useState<string | null>(null);
  const [editingPO, setEditingPO] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>({});

  const [transfers, setTransfers] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  
  const filteredData = pos.filter((item: any) => 
      Object.values(item).some(val => 
          val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  const { showAlert, showConfirm } = useAlert();

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [posRes, locRes, invRes, supRes, trRes] = await Promise.all([
        fetch("/api/purchase-orders"),
        fetch("/api/locations"),
        fetch("/api/inventory"),
        fetch("/api/suppliers"),
        fetch("/api/inventory/transfers"),
      ]);
      if (posRes.ok) setPos(await posRes.json());
      if (locRes.ok) setLocations(await locRes.json());
      if (invRes.ok) setInventoryItems(await invRes.json());
      if (supRes.ok) setSuppliers(await supRes.json());
      if (trRes.ok) {
        const allTransfers = await trRes.json();
        setTransfers(allTransfers.filter((t: any) => t.status === "IN_TRANSIT"));
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getPaymentStatus = (po: any) => {
    const receipts = po.receipts || [];
    if (receipts.length === 0) return null;
    const hasUnpaid = receipts.some((r: any) => r.paymentStatus === "UNPAID");
    const hasPaid = receipts.some((r: any) => r.paymentStatus === "PAID");
    if (hasUnpaid && hasPaid) return "PARTIAL";
    if (hasUnpaid) return "UNPAID";
    return "PAID";
  };

  const handlePayPO = async (po: any) => {
    const confirmed = await showConfirm(`Bayar PO ini senilai Rp ${po.totalAmount.toLocaleString("id-ID")}? Journal: Dr. Accounts Payable / Cr. Bank BCA.`, { title: "Konfirmasi Pembayaran" });
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/purchase-orders/${po.id}/pay`, { method: "POST" });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      showAlert("Pembayaran berhasil dicatat!", { type: "success" });
      fetchData();
    } catch (e: any) {
      showAlert(e.message, { type: "error" });
    }
  };

  const handleReceivePO = (po: any) => {
    setSelectedPO(po);
    setReceiveModalOpen(true);
  };

  const handleEditPO = (po: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPO(po);
    setEditForm({
      supplierId: po.supplierId || "",
      legacySupplier: po.legacySupplier || "",
      totalAmount: po.totalAmount,
      status: po.status,
      isPrepaid: po.isPrepaid,
      locationId: po.locationId,
    });
  };

  const handleEditSave = async () => {
    try {
      const res = await fetch("/api/purchase-orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingPO.id, ...editForm, totalAmount: Number(editForm.totalAmount) }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      showAlert("PO berhasil diupdate!", { type: "success" });
      setEditingPO(null);
      fetchData();
    } catch (err: any) {
      showAlert(err.message, { type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h1 className="text-xl sm:text-2xl font-bold">Purchase Orders (PO)</h1>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-black text-white px-4 py-2 rounded-md flex items-center gap-2 hover:bg-gray-800"
        >
          <Plus className="w-4 h-4" /> New PO
        </button>
      </div>

      
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-md p-4 rounded-xl shadow-sm border border-white/50">
        <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input 
                type="text" 
                placeholder="Search purchase orders..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
            />
        </div>
        <button 
            onClick={() => downloadCSV(filteredData, "purchase_orders_export.csv")}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
        >
            <Download className="w-4 h-4" />
            Export CSV
        </button>
      </div>

      {/* Transfer In Transit */}
      {transfers.length > 0 && (
        <div className="bg-orange-50 border-2 border-orange-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 flex items-center gap-2 border-b border-orange-200">
            <ArrowRightLeft className="w-5 h-5 text-orange-600" />
            <h2 className="font-bold text-gray-900">Transfer In Transit</h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-orange-200 text-orange-700">{transfers.length}</span>
          </div>
          <div className="divide-y divide-orange-100">
            {transfers.map((t: any) => (
              <div key={t.id} className="px-5 py-3 flex items-start justify-between gap-4">
                <div>
                  <p className="font-bold text-sm text-gray-900">{t.fromLocation?.name} → {t.toLocation?.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{new Date(t.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })} · {t.items?.length} items</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {t.items?.map((item: any) => (
                      <span key={item.id} className="text-[10px] bg-white border border-orange-200 text-gray-700 px-2 py-0.5 rounded-full">
                        {item.inventoryItem?.name} <strong>{item.quantity} {item.inventoryItem?.purchaseUnit || item.inventoryItem?.unit}</strong>
                      </span>
                    ))}
                  </div>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 animate-pulse shrink-0">
                  DALAM PERJALANAN
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile card view */}
      <div className="md:hidden space-y-3">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : filteredData.map((po: any) => {
          const statusColor = po.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700';
          return (
            <div key={po.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p className="font-bold text-gray-900">{typeof po.supplier === 'object' ? po.supplier?.name : po.supplier || po.legacySupplier || "-"}</p>
                  <p className="text-xs text-gray-500">{new Date(po.createdAt).toLocaleDateString("id-ID")} · {po.location?.name}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusColor}`}>{po.status}</span>
                  {(() => { const ps = getPaymentStatus(po); return ps === "UNPAID" ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">UNPAID</span> : ps === "PAID" ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">PAID</span> : ps === "PARTIAL" ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">PARTIAL PAID</span> : null; })()}
                </div>
              </div>
              <div className="text-sm text-gray-700 mb-2">
                {(po.items || []).map((item: any, i: number) => (
                  <div key={i} className="flex justify-between">
                    <span className="truncate mr-2">{item.inventoryItem?.name}</span>
                    <span className="shrink-0 font-medium">{item.quantityOrdered} {item.inventoryItem?.purchaseUnit || item.inventoryItem?.unit || ''}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center border-t border-gray-100 pt-2 mt-2">
                <span className="font-bold text-sm">Rp {po.totalAmount.toLocaleString("id-ID")}</span>
                <div className="flex gap-2">
                  {(po.status === "PENDING" || po.status === "PARTIAL_RECEIVED") && (
                    <button onClick={() => handleReceivePO(po)} className="text-xs font-bold text-white bg-bbc-primary px-3 py-1.5 rounded-lg active:scale-95">
                      Receive
                    </button>
                  )}
                  {getPaymentStatus(po) === "UNPAID" && (
                    <button onClick={() => handlePayPO(po)} className="text-xs font-bold text-white bg-green-600 px-3 py-1.5 rounded-lg active:scale-95">
                      Bayar
                    </button>
                  )}
                  <button onClick={(e) => handleEditPO(po, e)} className="text-xs text-gray-500 bg-gray-100 p-1.5 rounded-lg">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {/* Receipt photos */}
              {(po.receipts || []).filter((r: any) => r.photoUrl).length > 0 && (
                <div className="flex gap-2 mt-2 pt-2 border-t border-gray-100">
                  {(po.receipts || []).filter((r: any) => r.photoUrl).map((r: any) => (
                    <a key={r.id} href={r.photoUrl} target="_blank" rel="noreferrer">
                      <img src={r.photoUrl} alt="surat jalan" className="w-12 h-12 object-cover rounded-lg border border-gray-200" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop table view */}
      <div className="hidden md:block bg-white/80 backdrop-blur-md rounded-xl shadow-sm border border-white/50 overflow-x-auto">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">Loading data...</div>
        ) : pos.length === 0 ? (
          <div className="p-12 pl-4 text-center flex flex-col justify-center items-center text-gray-500">
            <PackageSearch className="w-12 h-12 mb-4 text-gray-300" />
            <p>No purchase orders found.</p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr className="bg-white/60 border-b border-gray-200/60 text-sm text-gray-600">
                <th className="px-3 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date & ID</th>
                <th className="px-3 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Supplier</th>
                <th className="px-3 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">Storage</th>
                <th className="px-3 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-3 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-3 lg:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredData.map((po: any) => {
                const isExpanded = expandedPO === po.id;
                const statusStyle = po.status === 'COMPLETED' || po.status === 'RECEIVED'
                  ? { backgroundColor: '#dcfce7', color: '#166534' }
                  : { backgroundColor: '#fef3c7', color: '#92400e' };
                return (
                  <React.Fragment key={po.id}>
                    <tr
                      className="hover:bg-white/60 transition-colors cursor-pointer"
                      onClick={() => setExpandedPO(isExpanded ? null : po.id)}
                    >
                      <td className="px-3 lg:px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {new Date(po.createdAt).toLocaleDateString("id-ID")}
                        </div>
                        <div className="text-xs text-gray-500">
                          {po.id.split("-")[0]}
                        </div>
                      </td>
                      <td className="px-3 lg:px-6 py-4">
                        <div className="text-sm text-gray-900 flex flex-wrap items-center gap-1">
                          {typeof po.supplier === 'object' ? po.supplier?.name : po.supplier || po.legacySupplier || "-"}
                          {po.source === "replenishment" && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">
                              Replenishment
                            </span>
                          )}
                          {po.isPrepaid && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700">
                              Prepaid
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500">{po.items?.length || 0} items</div>
                      </td>
                      <td className="px-3 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-500 hidden lg:table-cell">
                        {po.location?.name || "-"}
                      </td>
                      <td className="px-3 lg:px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        Rp {po.totalAmount.toLocaleString("id-ID")}
                      </td>
                      <td className="px-3 lg:px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span
                            style={{ ...statusStyle, padding: '2px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}
                          >
                            {po.status === 'COMPLETED' || po.status === 'RECEIVED' ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                            {po.status}
                          </span>
                          {(() => { const ps = getPaymentStatus(po); return ps === "UNPAID" ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 w-fit">UNPAID</span> : ps === "PAID" ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700 w-fit">PAID</span> : null; })()}
                        </div>
                      </td>
                      <td className="px-3 lg:px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                          {(po.status === "PENDING" || po.status === "PARTIAL_RECEIVED") && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleReceivePO(po); }}
                              className="text-bbc-primary hover:text-blue-900 bg-bbc-primary/10 px-3 py-1 rounded"
                            >
                              Receive
                            </button>
                          )}
                          {getPaymentStatus(po) === "UNPAID" && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handlePayPO(po); }}
                              className="text-green-700 hover:text-green-900 bg-green-100 px-3 py-1 rounded font-bold text-xs"
                            >
                              Bayar
                            </button>
                          )}
                          <button
                            onClick={(e) => handleEditPO(po, e)}
                            className="text-gray-500 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 p-1.5 rounded transition-colors"
                            title="Edit PO"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={6} style={{ padding: '16px 24px', backgroundColor: '#f9fafb' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '14px' }}>
                            <div>
                              <div style={{ fontWeight: 700, color: '#374151', marginBottom: '8px' }}>Supplier</div>
                              <div style={{ color: '#6b7280' }}>{typeof po.supplier === 'object' ? po.supplier?.name : po.supplier || po.legacySupplier || "-"}</div>
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: '#374151', marginBottom: '8px' }}>Dates</div>
                              <div style={{ color: '#6b7280' }}>Created: {new Date(po.createdAt).toLocaleDateString("id-ID")}</div>
                              {po.receivedAt && <div style={{ color: '#6b7280' }}>Received: {new Date(po.receivedAt).toLocaleDateString("id-ID")}</div>}
                            </div>
                            <div style={{ gridColumn: '1 / -1' }}>
                              <div style={{ fontWeight: 700, color: '#374151', marginBottom: '8px' }}>Items</div>
                              <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                                <thead>
                                  <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                                    <th style={{ textAlign: 'left', padding: '4px 8px', color: '#9ca3af', fontWeight: 600 }}>Item</th>
                                    <th style={{ textAlign: 'right', padding: '4px 8px', color: '#9ca3af', fontWeight: 600 }}>Qty</th>
                                    <th style={{ textAlign: 'right', padding: '4px 8px', color: '#9ca3af', fontWeight: 600 }}>Unit Price</th>
                                    <th style={{ textAlign: 'right', padding: '4px 8px', color: '#9ca3af', fontWeight: 600 }}>Subtotal</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(po.items || []).map((item: any, idx: number) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}>
                                      <td style={{ padding: '4px 8px', color: '#374151' }}>{item.inventoryItem?.name || item.name || '-'}</td>
                                      <td style={{ padding: '4px 8px', textAlign: 'right', color: '#374151' }}>
                                        {item.quantityOrdered} <span style={{ color: '#9ca3af', fontSize: '11px' }}>{item.inventoryItem?.purchaseUnit || item.inventoryItem?.unit || ''}</span>
                                      </td>
                                      <td style={{ padding: '4px 8px', textAlign: 'right', color: '#374151' }}>Rp {(item.unitPrice || 0).toLocaleString('id-ID')}</td>
                                      <td style={{ padding: '4px 8px', textAlign: 'right', fontWeight: 600, color: '#374151' }}>Rp {((item.unitPrice || 0) * (item.quantityOrdered || 0)).toLocaleString('id-ID')}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div style={{ fontWeight: 700, color: '#374151' }}>Total: <span style={{ color: '#142751' }}>Rp {po.totalAmount.toLocaleString("id-ID")}</span></div>
                              {(po.status === "PENDING" || po.status === "PARTIAL_RECEIVED") && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleReceivePO(po); }}
                                  className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold text-sm shadow-md active:scale-95 transition-all"
                                >
                                  <PackageSearch className="w-4 h-4" /> Receive Barang
                                </button>
                              )}
                            </div>
                            {(po.receipts || []).length > 0 && (
                              <div style={{ gridColumn: '1 / -1' }}>
                                <div style={{ fontWeight: 700, color: '#374151', marginBottom: '8px' }}>Penerimaan Barang</div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                  {(po.receipts || []).map((receipt: any) => (
                                    <div key={receipt.id} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px', padding: '10px 12px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                      <div style={{ flex: 1, fontSize: '13px' }}>
                                        <div style={{ fontWeight: 600 }}>{new Date(receipt.date).toLocaleDateString("id-ID")} · Rp {(receipt.amountBilled || 0).toLocaleString("id-ID")}</div>
                                        <div style={{ color: '#6b7280', marginTop: '2px' }}>
                                          {receipt.invoiceNumber && <span>SJ: {receipt.invoiceNumber} · </span>}
                                          <span style={{ color: receipt.paymentStatus === 'PAID' ? '#16a34a' : '#d97706', fontWeight: 600 }}>{receipt.paymentStatus}</span>
                                        </div>
                                      </div>
                                      {receipt.photoUrl && (
                                        <a href={receipt.photoUrl} target="_blank" rel="noreferrer">
                                          <img src={receipt.photoUrl} alt="surat jalan" style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #d1d5db', cursor: 'pointer' }} />
                                        </a>
                                      )}
                                    </div>
                                  ))}
                                </div>
                                {getPaymentStatus(po) === "UNPAID" && (
                                  <button onClick={() => handlePayPO(po)} style={{ marginTop: '8px', background: '#16a34a', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                                    Bayar Rp {po.totalAmount.toLocaleString("id-ID")}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <PurchaseOrderFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false);
          fetchData();
        }}
        locations={locations}
        inventoryItems={inventoryItems}
        suppliers={suppliers}
      />

      {selectedPO && (
        <ReceivePOModal
          isOpen={receiveModalOpen}
          onClose={() => { setReceiveModalOpen(false); setSelectedPO(null); }}
          po={selectedPO}
          onSuccess={() => {
            setReceiveModalOpen(false);
            setSelectedPO(null);
            fetchData();
          }}
        />
      )}

      {editingPO && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex justify-between items-center p-5 border-b">
              <h2 className="font-bold text-lg">Edit PO</h2>
              <button onClick={() => setEditingPO(null)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Supplier (DB)</label>
                <select value={editForm.supplierId} onChange={e => setEditForm((f: any) => ({ ...f, supplierId: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary">
                  <option value="">— Pilih supplier —</option>
                  {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Legacy Supplier (nama manual)</label>
                <input value={editForm.legacySupplier} onChange={e => setEditForm((f: any) => ({ ...f, legacySupplier: e.target.value }))}
                  placeholder="Nama supplier manual (opsional)"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Total Amount (Rp)</label>
                <input type="number" value={editForm.totalAmount} onChange={e => setEditForm((f: any) => ({ ...f, totalAmount: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Status</label>
                <select value={editForm.status} onChange={e => setEditForm((f: any) => ({ ...f, status: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary">
                  <option value="PENDING">PENDING</option>
                  <option value="PARTIAL_RECEIVED">PARTIAL_RECEIVED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="edit-prepaid" checked={editForm.isPrepaid}
                  onChange={e => setEditForm((f: any) => ({ ...f, isPrepaid: e.target.checked }))} />
                <label htmlFor="edit-prepaid" className="text-sm font-medium">Prepaid (sudah dibayar di muka)</label>
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setEditingPO(null)}
                className="flex-1 border rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50">
                Batal
              </button>
              <button onClick={handleEditSave}
                className="flex-1 bg-bbc-primary text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-bbc-primary/90">
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
