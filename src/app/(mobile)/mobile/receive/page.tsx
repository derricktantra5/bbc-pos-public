"use client";

import { useState, useEffect, useRef } from "react";
import { ArrowLeft, PackageCheck, ChevronDown, ChevronUp, Save, Loader2, Check, Camera, X, Warehouse, Truck } from "lucide-react";
import Link from "next/link";
import { useAlert } from "@/components/ui/AlertContext";
import { format } from "date-fns";

type POItem = {
    id: string;
    inventoryItem: { name: string; purchaseUnit: string | null; unit: string; caseSize?: number };
    quantityOrdered: number;
    quantityReceived: number;
    unitPrice: number;
};

type PO = {
    id: string;
    supplier: { name: string } | null;
    legacySupplier: string | null;
    locationId: string;
    date: string;
    status: string;
    totalAmount: number;
    isPrepaid: boolean;
    items: POItem[];
};

type TransferItemT = {
    id: string;
    inventoryItem: { name: string; purchaseUnit: string | null; unit: string };
    quantity: number;
};

type Transfer = {
    id: string;
    fromLocation: { name: string };
    toLocation: { name: string; id?: string };
    toLocationId: string;
    status: string;
    items: TransferItemT[];
    createdAt: string;
};

type Receivable = { type: "po"; data: PO; sortDate: number } | { type: "transfer"; data: Transfer; sortDate: number };

export default function MobileReceivePage() {
    const { showAlert } = useAlert();
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const [pos, setPos] = useState<PO[]>([]);
    const [transfers, setTransfers] = useState<Transfer[]>([]);
    const [loading, setLoading] = useState(true);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [expandedType, setExpandedType] = useState<"po" | "transfer" | null>(null);
    const [receiveQtys, setReceiveQtys] = useState<Record<string, number>>({});
    const [receiveModes, setReceiveModes] = useState<Record<string, "case" | "unit">>({});
    const [submitting, setSubmitting] = useState(false);
    const [invoiceNo, setInvoiceNo] = useState("");
    const [photo, setPhoto] = useState<string | null>(null);
    const [cameraActive, setCameraActive] = useState(false);
    const [undoInfo, setUndoInfo] = useState<{ type: "po" | "transfer"; poId?: string; receiptId?: string; transferId?: string; label: string } | null>(null);
    const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    // Backdate input (datetime-local). Blank = use NOW. Lets barista record a
    // transfer that arrived earlier but wasn't marked received yet.
    const [backdate, setBackdate] = useState("");

    const startUndoTimer = (info: typeof undoInfo) => {
        if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
        setUndoInfo(info);
        undoTimerRef.current = setTimeout(() => setUndoInfo(null), 10000);
    };

    const handleUndo = async () => {
        if (!undoInfo) return;
        if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
        setSubmitting(true);
        try {
            let res: Response;
            if (undoInfo.type === "po") {
                res = await fetch(`/api/purchase-orders/${undoInfo.poId}/receive/undo`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ receiptId: undoInfo.receiptId }),
                });
            } else {
                res = await fetch(`/api/inventory/transfers/${undoInfo.transferId}/undo`, {
                    method: "POST",
                });
            }
            if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Gagal undo"); }
            showAlert("Berhasil di-undo!", { type: "success" });
            setUndoInfo(null);
            setLoading(true);
            fetchData();
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setSubmitting(false);
        }
    };

    const fetchData = async () => {
        try {
            const [poRes, trRes] = await Promise.all([
                fetch("/api/purchase-orders"),
                fetch("/api/inventory/transfers"),
            ]);
            const poData = await poRes.json();
            const trData = await trRes.json();

            // Find cafe location: from localStorage, or default to first CAFE type
            let myLocationId = typeof window !== "undefined" ? localStorage.getItem("bbc_pos_location_id") : null;
            if (!myLocationId) {
                // Fallback: find cafe from PO data (location with type CAFE)
                const cafePO = (Array.isArray(poData) ? poData : []).find((p: any) => p.location?.type === "CAFE");
                if (cafePO) myLocationId = cafePO.locationId;
            }

            const activePOs = (Array.isArray(poData) ? poData : []).filter(
                (p: PO) => (p.status === "PENDING" || p.status === "PARTIAL_RECEIVED")
                    && (!myLocationId || p.locationId === myLocationId)
            );
            setPos(activePOs);

            // Filter transfers: IN_TRANSIT only, filter by barista's location
            const activeTransfers = (Array.isArray(trData) ? trData : []).filter(
                (t: Transfer) => t.status === "IN_TRANSIT" && (!myLocationId || t.toLocationId === myLocationId)
            );
            setTransfers(activeTransfers);
        } catch {
            // ignore
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    // Build unified sorted list
    const receivables: Receivable[] = [
        ...pos.map(p => ({ type: "po" as const, data: p, sortDate: new Date(p.date).getTime() })),
        ...transfers.map(t => ({ type: "transfer" as const, data: t, sortDate: new Date(t.createdAt).getTime() })),
    ].sort((a, b) => b.sortDate - a.sortDate);

    const startCamera = async () => {
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
            streamRef.current = mediaStream;
            setCameraActive(true);
            setTimeout(() => {
                if (videoRef.current) videoRef.current.srcObject = mediaStream;
            }, 100);
        } catch {
            showAlert("Akses kamera ditolak.", { type: "error" });
        }
    };

    const stopCamera = () => {
        streamRef.current?.getTracks().forEach(t => t.stop());
        streamRef.current = null;
        setCameraActive(false);
    };

    const capturePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const ctx = canvasRef.current.getContext("2d");
            const MAX_WIDTH = 480;
            const scale = Math.min(1, MAX_WIDTH / videoRef.current.videoWidth);
            canvasRef.current.width = videoRef.current.videoWidth * scale;
            canvasRef.current.height = videoRef.current.videoHeight * scale;
            ctx?.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
            setPhoto(canvasRef.current.toDataURL("image/jpeg", 0.7));
            stopCamera();
        }
    };

    const toggleCard = (id: string, type: "po" | "transfer") => {
        if (expandedId === id) {
            setExpandedId(null);
            setExpandedType(null);
            stopCamera();
            setPhoto(null);
            return;
        }
        // Collapse previous
        stopCamera();
        setPhoto(null);
        setExpandedId(id);
        setExpandedType(type);

        if (type === "po") {
            const po = pos.find(p => p.id === id);
            if (po) {
                const qtys: Record<string, number> = {};
                po.items.forEach(item => {
                    const remaining = item.quantityOrdered - item.quantityReceived;
                    qtys[item.id] = Math.max(0, remaining);
                });
                setReceiveQtys(qtys);
            }
            setInvoiceNo("");
        }
    };

    const handlePOSubmit = async (po: PO) => {
        const itemsToReceive = po.items
            .map(item => ({
                poItemId: item.id,
                quantityReceived: receiveQtys[item.id] || 0,
            }))
            .filter(i => i.quantityReceived > 0);

        if (itemsToReceive.length === 0) {
            showAlert("Isi jumlah barang yang diterima.", { type: "warning" });
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch(`/api/purchase-orders/${po.id}/receive`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    items: itemsToReceive,
                    isCredit: !po.isPrepaid,
                    invoiceNumber: invoiceNo || null,
                    photoUrl: photo || null,
                }),
            });

            if (!res.ok) {
                const d = await res.json();
                throw new Error(d.error || "Gagal terima barang");
            }

            const result = await res.json();
            showAlert("Barang berhasil diterima!", { type: "success" });
            startUndoTimer({ type: "po", poId: po.id, receiptId: result.receiptId, label: getSupplierName(po) });
            setPhoto(null);
            setExpandedId(null);
            setExpandedType(null);
            setLoading(true);
            fetchData();
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setSubmitting(false);
        }
    };

    const handleTransferReceive = async (transfer: Transfer) => {
        setSubmitting(true);
        try {
            const res = await fetch(`/api/inventory/transfers/${transfer.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    date: backdate ? new Date(backdate).toISOString() : undefined,
                }),
            });

            if (!res.ok) {
                const d = await res.json();
                throw new Error(d.error || "Gagal terima transfer");
            }

            showAlert("Transfer diterima!", { type: "success" });
            setBackdate("");
            startUndoTimer({ type: "transfer", transferId: transfer.id, label: transfer.fromLocation.name });
            setExpandedId(null);
            setExpandedType(null);
            setLoading(true);
            fetchData();
        } catch (e: any) {
            showAlert(e.message, { type: "error" });
        } finally {
            setSubmitting(false);
        }
    };

    const getSupplierName = (po: PO) =>
        (typeof po.supplier === "object" ? po.supplier?.name : null) || po.legacySupplier || "Tanpa Supplier";

    return (
        <div className="flex flex-col h-full bg-gray-50 max-w-md mx-auto relative shadow-lg">
            <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
                <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded">
                    <ArrowLeft className="w-6 h-6" />
                </Link>
                <div className="flex-1">
                    <h1 className="font-bold text-lg leading-none">Terima Barang</h1>
                    <p className="text-xs opacity-80">
                        {pos.length > 0 && `${pos.length} PO`}
                        {pos.length > 0 && transfers.length > 0 && " + "}
                        {transfers.length > 0 && `${transfers.length} transfer`}
                        {pos.length === 0 && transfers.length === 0 && "Tidak ada"}
                        {" "}menunggu
                    </p>
                </div>
            </header>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-8">
                {loading ? (
                    <div className="text-center text-gray-400 py-12">Memuat data...</div>
                ) : receivables.length === 0 ? (
                    <div className="text-center text-gray-400 py-12">
                        <PackageCheck className="w-12 h-12 mx-auto mb-3 opacity-20" />
                        <p className="font-bold">Tidak ada barang yang perlu diterima.</p>
                    </div>
                ) : (
                    receivables.map(item => {
                        if (item.type === "po") {
                            const po = item.data;
                            const isExpanded = expandedId === po.id && expandedType === "po";
                            const totalRemaining = po.items.reduce((s, i) => s + Math.max(0, i.quantityOrdered - i.quantityReceived), 0);

                            return (
                                <div key={`po-${po.id}`} className={`rounded-2xl border-2 overflow-hidden transition-all ${isExpanded ? "border-bbc-primary bg-blue-50" : "border-gray-200 bg-white"}`}>
                                    <button onClick={() => toggleCard(po.id, "po")} className="w-full p-4 flex items-center justify-between text-left">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 flex items-center gap-1 shrink-0">
                                                    <Truck className="w-3 h-3" /> SUPPLIER
                                                </span>
                                            </div>
                                            <p className="font-bold text-gray-900 truncate">{getSupplierName(po)}</p>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                {format(new Date(po.date), "dd MMM yyyy")} · {po.items.length} items
                                            </p>
                                            <div className="flex gap-1.5 mt-1.5">
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${po.status === "PARTIAL_RECEIVED" ? "bg-amber-100 text-amber-700" : "bg-gray-100 text-gray-600"}`}>
                                                    {po.status === "PARTIAL_RECEIVED" ? "SEBAGIAN" : "BELUM DITERIMA"}
                                                </span>
                                                {po.isPrepaid && (
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">PREPAID</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0 ml-2">
                                            <span className="text-sm font-bold text-bbc-primary">{totalRemaining} sisa</span>
                                            {isExpanded ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                                        </div>
                                    </button>

                                    {isExpanded && (
                                        <div className="px-4 pb-4 space-y-3 border-t border-gray-100">
                                            {po.items.map(poItem => {
                                                const remaining = poItem.quantityOrdered - poItem.quantityReceived;
                                                const unit = poItem.inventoryItem.purchaseUnit || poItem.inventoryItem.unit;
                                                const caseSize = poItem.inventoryItem.caseSize ?? 1;
                                                const hasCase = caseSize > 1;
                                                const mode = receiveModes[poItem.id] ?? (hasCase ? "case" : "unit");
                                                const isDone = remaining <= 0;
                                                const inputValueInUnits = receiveQtys[poItem.id] ?? 0;
                                                const inputDisplay = mode === "case" ? Math.floor(inputValueInUnits / caseSize) + (inputValueInUnits % caseSize ? "+" : "") : inputValueInUnits;

                                                return (
                                                    <div key={poItem.id} className={`p-3 rounded-xl border ${isDone ? "bg-green-50 border-green-200" : "bg-white border-gray-100"}`}>
                                                        <div className="flex justify-between items-start mb-2">
                                                            <div>
                                                                <p className="font-bold text-sm text-gray-900">{poItem.inventoryItem.name}</p>
                                                                <p className="text-[10px] text-gray-400">
                                                                    Order: {poItem.quantityOrdered} {unit} · Sudah: {poItem.quantityReceived} {unit}
                                                                    {hasCase && <span className="block text-[9px] text-bbc-primary font-semibold">(1 DUS = {caseSize} {unit})</span>}
                                                                </p>
                                                            </div>
                                                            {isDone ? (
                                                                <Check className="w-5 h-5 text-green-500" />
                                                            ) : (
                                                                <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                                                                    sisa {remaining} {unit}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {!isDone && (
                                                            <div className="space-y-2">
                                                                {hasCase && (
                                                                    <div className="flex gap-1 text-[10px] font-bold">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setReceiveModes(prev => ({ ...prev, [poItem.id]: "case" }))}
                                                                            className={`flex-1 py-1 rounded-md transition-colors ${mode === "case" ? "bg-bbc-primary text-white" : "bg-gray-100 text-gray-600"}`}
                                                                        >
                                                                            DUS
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setReceiveModes(prev => ({ ...prev, [poItem.id]: "unit" }))}
                                                                            className={`flex-1 py-1 rounded-md transition-colors ${mode === "unit" ? "bg-bbc-primary text-white" : "bg-gray-100 text-gray-600"}`}
                                                                        >
                                                                            {unit}
                                                                        </button>
                                                                    </div>
                                                                )}
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-xs text-gray-500 shrink-0">Terima:</span>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        step={1}
                                                                        value={mode === "case"
                                                                            ? (Math.floor(inputValueInUnits / caseSize) || (inputValueInUnits === 0 ? 0 : ""))
                                                                            : inputValueInUnits}
                                                                        onChange={e => {
                                                                            const raw = Number(e.target.value);
                                                                            const inUnits = mode === "case" ? raw * caseSize : raw;
                                                                            setReceiveQtys(prev => ({ ...prev, [poItem.id]: Math.min(inUnits, remaining) }));
                                                                        }}
                                                                        className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-center font-bold text-lg focus:outline-none focus:border-bbc-primary"
                                                                    />
                                                                    <span className="text-xs font-bold text-gray-500 shrink-0">{mode === "case" ? "DUS" : unit}</span>
                                                                </div>
                                                                {hasCase && mode === "case" && inputValueInUnits > 0 && (
                                                                    <p className="text-[10px] text-bbc-primary font-semibold text-right">= {inputValueInUnits} {unit}</p>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}

                                            <input
                                                type="text"
                                                value={invoiceNo}
                                                onChange={e => setInvoiceNo(e.target.value)}
                                                placeholder="No. surat jalan (opsional)"
                                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-bbc-primary"
                                            />

                                            <div className="space-y-2">
                                                <p className="text-xs font-semibold text-gray-500 uppercase">Foto Surat Jalan (Opsional)</p>
                                                {cameraActive && (
                                                    <div className="relative rounded-xl overflow-hidden bg-black">
                                                        <video ref={videoRef} autoPlay playsInline muted className="w-full" />
                                                        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-3">
                                                            <button type="button" onClick={capturePhoto}
                                                                className="bg-white text-black font-bold px-5 py-2 rounded-full text-sm shadow-lg">
                                                                Ambil Foto
                                                            </button>
                                                            <button type="button" onClick={stopCamera}
                                                                className="bg-black/60 text-white px-4 py-2 rounded-full text-sm">
                                                                <X className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                                {photo ? (
                                                    <div className="relative">
                                                        <img src={photo} alt="Surat jalan" className="w-full rounded-xl border" />
                                                        <button type="button" onClick={() => setPhoto(null)}
                                                            className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1">
                                                            <X className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                ) : !cameraActive && (
                                                    <button type="button" onClick={startCamera}
                                                        className="w-full border-2 border-dashed border-gray-300 rounded-xl py-3 flex items-center justify-center gap-2 text-sm text-gray-500 hover:bg-gray-50">
                                                        <Camera className="w-5 h-5" /> Buka Kamera
                                                    </button>
                                                )}
                                            </div>
                                            <canvas ref={canvasRef} className="hidden" />

                                            <button
                                                onClick={() => handlePOSubmit(po)}
                                                disabled={submitting}
                                                className="w-full bg-black text-white p-4 rounded-xl font-bold flex items-center justify-center shadow-lg hover:bg-gray-800 disabled:opacity-50 active:scale-95 transition-transform"
                                            >
                                                {submitting ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Save className="w-5 h-5 mr-2" />}
                                                {submitting ? "Memproses..." : "Terima Barang"}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        // Transfer card
                        const transfer = item.data;
                        const isExpanded = expandedId === transfer.id && expandedType === "transfer";

                        return (
                            <div key={`tr-${transfer.id}`} className={`rounded-2xl border-2 overflow-hidden transition-all ${isExpanded ? "border-orange-500 bg-orange-50" : "border-orange-200 bg-white"}`}>
                                <button onClick={() => toggleCard(transfer.id, "transfer")} className="w-full p-4 flex items-center justify-between text-left">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 flex items-center gap-1 shrink-0">
                                                <Warehouse className="w-3 h-3" /> GUDANG
                                            </span>
                                        </div>
                                        <p className="font-bold text-gray-900 truncate">{transfer.fromLocation.name}</p>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            {format(new Date(transfer.createdAt), "dd MMM yyyy")} · {transfer.items.length} items
                                        </p>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 animate-pulse mt-1.5 inline-block">
                                            DALAM PERJALANAN
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0 ml-2">
                                        <span className="text-sm font-bold text-orange-600">{transfer.items.length} item</span>
                                        {isExpanded ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                                    </div>
                                </button>

                                {isExpanded && (
                                    <div className="px-4 pb-4 space-y-3 border-t border-orange-100">
                                        {transfer.items.map(ti => {
                                            const unit = ti.inventoryItem.purchaseUnit || ti.inventoryItem.unit;
                                            return (
                                                <div key={ti.id} className="p-3 rounded-xl border border-orange-100 bg-white">
                                                    <div className="flex justify-between items-center">
                                                        <p className="font-bold text-sm text-gray-900">{ti.inventoryItem.name}</p>
                                                        <span className="text-sm font-bold text-orange-700">{ti.quantity} {unit}</span>
                                                    </div>
                                                </div>
                                            );
                                        })}

                                        <div className="bg-amber-50 rounded-xl p-3 border border-amber-200">
                                            <label className="block text-[11px] font-bold text-amber-700 uppercase mb-1.5">Tanggal Diterima (opsional)</label>
                                            <input
                                                type="datetime-local"
                                                value={backdate}
                                                onChange={e => setBackdate(e.target.value)}
                                                className="w-full border p-2.5 rounded-lg bg-white outline-none text-sm"
                                            />
                                            <p className="text-[10px] text-amber-700 mt-1">Kosongkan = pakai waktu sekarang. Isi kalau transfer fisik udah dateng tapi lupa tandai supaya opname yg akan datang gak misread.</p>
                                        </div>

                                        <button
                                            onClick={() => handleTransferReceive(transfer)}
                                            disabled={submitting}
                                            className="w-full bg-green-600 text-white p-4 rounded-xl font-bold flex items-center justify-center shadow-lg hover:bg-green-700 disabled:opacity-50 active:scale-95 transition-transform"
                                        >
                                            {submitting ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Check className="w-5 h-5 mr-2" />}
                                            {submitting ? "Memproses..." : "Tandai Diterima"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Undo toast */}
            {undoInfo && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 max-w-sm w-[90%] bg-gray-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 z-50 animate-in fade-in slide-in-from-bottom-4">
                    <p className="text-sm truncate">
                        {undoInfo.type === "po" ? "PO" : "Transfer"} {undoInfo.label} diterima
                    </p>
                    <button
                        onClick={handleUndo}
                        disabled={submitting}
                        className="shrink-0 bg-white text-gray-900 px-4 py-1.5 rounded-xl font-bold text-sm active:scale-95 transition-transform"
                    >
                        UNDO
                    </button>
                </div>
            )}
        </div>
    );
}
