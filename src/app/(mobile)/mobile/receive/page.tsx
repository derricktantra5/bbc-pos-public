"use client";

import { useState, useEffect, useRef } from "react";
import { ArrowLeft, PackageCheck, ChevronDown, ChevronUp, Save, Loader2, Check, Camera, X } from "lucide-react";
import Link from "next/link";
import { useAlert } from "@/components/ui/AlertContext";
import { format } from "date-fns";

type POItem = {
    id: string;
    inventoryItem: { name: string; purchaseUnit: string | null; unit: string };
    quantityOrdered: number;
    quantityReceived: number;
    unitPrice: number;
};

type PO = {
    id: string;
    supplier: { name: string } | null;
    legacySupplier: string | null;
    date: string;
    status: string;
    totalAmount: number;
    isPrepaid: boolean;
    items: POItem[];
};

export default function MobileReceivePage() {
    const { showAlert } = useAlert();
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const [pos, setPos] = useState<PO[]>([]);
    const [loading, setLoading] = useState(true);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [receiveQtys, setReceiveQtys] = useState<Record<string, number>>({});
    const [submitting, setSubmitting] = useState(false);
    const [invoiceNo, setInvoiceNo] = useState("");
    const [photo, setPhoto] = useState<string | null>(null);
    const [cameraActive, setCameraActive] = useState(false);

    useEffect(() => {
        fetch("/api/purchase-orders")
            .then(r => r.json())
            .then(data => {
                // Only show PENDING and PARTIAL_RECEIVED
                const active = data.filter((p: PO) => p.status === "PENDING" || p.status === "PARTIAL_RECEIVED");
                setPos(active);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, []);

    const startCamera = async () => {
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
            streamRef.current = mediaStream;
            setCameraActive(true);
            // Wire stream to video after state update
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

    const togglePO = (poId: string) => {
        if (expandedId === poId) {
            setExpandedId(null);
            stopCamera();
            setPhoto(null);
            return;
        }
        setExpandedId(poId);
        setPhoto(null);
        stopCamera();
        // Pre-fill remaining quantities
        const po = pos.find(p => p.id === poId);
        if (po) {
            const qtys: Record<string, number> = {};
            po.items.forEach(item => {
                const remaining = item.quantityOrdered - item.quantityReceived;
                qtys[item.id] = Math.max(0, remaining);
            });
            setReceiveQtys(qtys);
        }
        setInvoiceNo("");
    };

    const handleSubmit = async (po: PO) => {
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
                    isCredit: !po.isPrepaid, // prepaid → not credit; default → credit (hutang)
                    invoiceNumber: invoiceNo || null,
                    photoUrl: photo || null,
                }),
            });

            if (!res.ok) {
                const d = await res.json();
                throw new Error(d.error || "Gagal terima barang");
            }

            showAlert("Barang berhasil diterima! Stok ter-update.", { type: "success" });
            setPhoto(null);

            // Refresh list
            const refreshRes = await fetch("/api/purchase-orders");
            const refreshData = await refreshRes.json();
            setPos(refreshData.filter((p: PO) => p.status === "PENDING" || p.status === "PARTIAL_RECEIVED"));
            setExpandedId(null);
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
                    <p className="text-xs opacity-80">{pos.length} PO menunggu</p>
                </div>
            </header>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-8">
                {loading ? (
                    <div className="text-center text-gray-400 py-12">Memuat PO...</div>
                ) : pos.length === 0 ? (
                    <div className="text-center text-gray-400 py-12">
                        <PackageCheck className="w-12 h-12 mx-auto mb-3 opacity-20" />
                        <p className="font-bold">Tidak ada PO yang perlu diterima.</p>
                    </div>
                ) : (
                    pos.map(po => {
                        const isExpanded = expandedId === po.id;
                        const totalRemaining = po.items.reduce((s, i) => s + Math.max(0, i.quantityOrdered - i.quantityReceived), 0);

                        return (
                            <div key={po.id} className={`rounded-2xl border-2 overflow-hidden transition-all ${isExpanded ? "border-bbc-primary bg-blue-50" : "border-gray-200 bg-white"}`}>
                                {/* PO Header */}
                                <button
                                    onClick={() => togglePO(po.id)}
                                    className="w-full p-4 flex items-center justify-between text-left"
                                >
                                    <div>
                                        <p className="font-bold text-gray-900">{getSupplierName(po)}</p>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            {format(new Date(po.date), "dd MMM yyyy")} · {po.items.length} items · Rp {po.totalAmount.toLocaleString("id-ID")}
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
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-bbc-primary">{totalRemaining} sisa</span>
                                        {isExpanded ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                                    </div>
                                </button>

                                {/* Expanded: receive form */}
                                {isExpanded && (
                                    <div className="px-4 pb-4 space-y-3 border-t border-gray-100">
                                        {/* Items */}
                                        {po.items.map(item => {
                                            const remaining = item.quantityOrdered - item.quantityReceived;
                                            const unit = item.inventoryItem.purchaseUnit || item.inventoryItem.unit;
                                            const isDone = remaining <= 0;

                                            return (
                                                <div key={item.id} className={`p-3 rounded-xl border ${isDone ? "bg-green-50 border-green-200" : "bg-white border-gray-100"}`}>
                                                    <div className="flex justify-between items-start mb-2">
                                                        <div>
                                                            <p className="font-bold text-sm text-gray-900">{item.inventoryItem.name}</p>
                                                            <p className="text-[10px] text-gray-400">
                                                                Order: {item.quantityOrdered} {unit} · Sudah: {item.quantityReceived} {unit}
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
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs text-gray-500 shrink-0">Terima:</span>
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                max={remaining}
                                                                step={1}
                                                                value={receiveQtys[item.id] ?? 0}
                                                                onChange={e => setReceiveQtys(prev => ({ ...prev, [item.id]: Math.min(Number(e.target.value), remaining) }))}
                                                                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-center font-bold text-lg focus:outline-none focus:border-bbc-primary"
                                                            />
                                                            <span className="text-xs font-bold text-gray-500 shrink-0">{unit}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}

                                        {/* Invoice number */}
                                        <input
                                            type="text"
                                            value={invoiceNo}
                                            onChange={e => setInvoiceNo(e.target.value)}
                                            placeholder="No. surat jalan (opsional)"
                                            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-bbc-primary"
                                        />

                                        {/* Photo capture */}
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

                                        {/* Submit */}
                                        <button
                                            onClick={() => handleSubmit(po)}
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
                    })
                )}
            </div>
        </div>
    );
}
