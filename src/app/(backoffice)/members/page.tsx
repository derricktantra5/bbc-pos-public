"use client";

import React, { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { Plus, Edit2, Trash2, Award, Search, Download, QrCode, X, Wallet, RefreshCw } from "lucide-react";
import MemberFormModal, { MemberFormData } from "@/components/MemberFormModal";
import { useAlert } from "@/components/ui/AlertContext";
import Image from "next/image";

// QR Viewer Modal — shows a member's QR code for printing/sharing
function QRViewerModal({ member, onClose }: { member: MemberFormData; onClose: () => void }) {
    const [qrDataUrl, setQrDataUrl] = useState<string>("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchQR = async () => {
            try {
                const res = await fetch(`/api/members/qr?id=${member.id}`);
                if (res.ok) {
                    const data = await res.json();
                    setQrDataUrl(data.qrDataUrl);
                }
            } catch {
                // silently fail
            } finally {
                setLoading(false);
            }
        };
        if (member.id) fetchQR();
    }, [member.id]);

    const handlePrint = () => {
        const win = window.open("", "_blank");
        if (!win) return;
        win.document.write(`
            <html><head><title>BBC Member Card - ${member.name}</title>
            <style>body{font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:12px;color:#142751;}
            .card{border:2px solid #142751;border-radius:16px;padding:24px;text-align:center;width:280px;}
            img{width:200px;height:200px;}</style></head>
            <body><div class="card">
            <h2 style="margin:0 0 4px">BBC Coffee</h2>
            <p style="margin:0 0 16px;font-size:12px;color:#666">Loyalty Member Card</p>
            <img src="${qrDataUrl}" alt="QR Code" />
            <p style="margin:16px 0 4px;font-weight:bold;font-size:18px">${member.name}</p>
            <p style="margin:0;font-size:13px;color:#666">${member.phone}</p>
            <p style="margin:8px 0 0;font-size:12px;color:#999">${member.cupCount || 0} cups · Wallet: Rp ${((member as any).walletBalance || 0).toLocaleString('id-ID')}</p>
            </div></body></html>
        `);
        win.document.close();
        win.print();
    };

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl flex flex-col overflow-hidden">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                    <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <QrCode className="w-5 h-5 text-bbc-primary" />
                        Member QR Card
                    </h2>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full">
                        <X className="w-5 h-5 text-gray-500" />
                    </button>
                </div>

                <div className="p-6 flex flex-col items-center gap-4">
                    <div className="text-center">
                        <p className="font-bold text-xl text-gray-900">{member.name}</p>
                        <p className="text-sm text-gray-500">{member.phone}</p>
                        <p className="text-xs text-bbc-primary font-semibold mt-1">
                            {member.cupCount || 0} cups accumulated
                        </p>
                        <span className="block text-xs text-green-600 font-semibold">Wallet: Rp {((member as any).walletBalance || 0).toLocaleString("id-ID")}</span>
                    </div>

                    <div className="w-56 h-56 flex items-center justify-center bg-gray-50 rounded-xl border border-gray-200">
                        {loading ? (
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-bbc-primary" />
                        ) : qrDataUrl ? (
                            <Image src={qrDataUrl} alt="QR Code" width={200} height={200} className="rounded-lg" />
                        ) : (
                            <p className="text-sm text-gray-400 text-center px-4">Failed to load QR code</p>
                        )}
                    </div>

                    <p className="text-xs text-gray-400 text-center">
                        Show this QR at the POS counter for instant loyalty lookup
                    </p>

                    <button
                        onClick={handlePrint}
                        disabled={!qrDataUrl}
                        className="w-full py-2.5 bg-bbc-primary text-white rounded-lg font-bold text-sm disabled:opacity-50"
                    >
                        Print Card
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function MembersPage() {
    const [members, setMembers] = useState<MemberFormData[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selected, setSelected] = useState<MemberFormData | null>(null);
    const [qrMember, setQrMember] = useState<MemberFormData | null>(null);
    const [topupMember, setTopupMember] = useState<MemberFormData | null>(null);
    const [topupAmount, setTopupAmount] = useState("");
    const [topupNote, setTopupNote] = useState("");
    const [syncing, setSyncing] = useState(false);
    const { showAlert, showConfirm } = useAlert();

    const filteredData = members.filter((item: any) =>
        Object.values(item).some(val =>
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );

    const fetchMembers = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/members");
            const data = await res.json();
            setMembers(data);
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    useEffect(() => { fetchMembers(); }, []);

    const handleDelete = async (id: string | undefined) => {
        if (!id) return;
        const confirmed = await showConfirm("Delete this member? Loyalty data will be lost.", { destructive: true });
        if (!confirmed) return;
        await fetch(`/api/members/${id}`, { method: "DELETE" });
        fetchMembers();
    };

    const handleTopup = async () => {
        if (!topupMember?.id || !topupAmount) return;
        try {
            const res = await fetch(`/api/members/${topupMember.id}/wallet`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ amount: Number(topupAmount), note: topupNote }),
            });
            if (!res.ok) throw new Error("Failed");
            const data = await res.json();
            showAlert(`Wallet topped up! New balance: Rp ${data.walletBalance.toLocaleString("id-ID")}`, { type: "success" });
            setTopupMember(null);
            setTopupAmount("");
            setTopupNote("");
            fetchMembers();
        } catch {
            showAlert("Failed to topup wallet", { type: "error" });
        }
    };

    const handleSync = async () => {
        const confirmed = await showConfirm("Sync members from BBC membership website? This will create/update members based on external data.", { title: "Sync Membership" });
        if (!confirmed) return;
        setSyncing(true);
        try {
            const res = await fetch("/api/members/sync", { method: "POST" });
            const data = await res.json();
            if (res.ok) {
                showAlert(data.message, { type: "success" });
                fetchMembers();
            } else {
                showAlert(data.error || "Sync failed", { type: "error" });
            }
        } catch {
            showAlert("Network error during sync", { type: "error" });
        } finally {
            setSyncing(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Members & Loyalty</h1>
                    <p className="text-gray-600 mt-1">Manage customer membership and cup points.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleSync}
                        disabled={syncing}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150 disabled:opacity-50"
                    >
                        <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                        {syncing ? "Syncing..." : "Sync BBC"}
                    </button>
                    <button
                        onClick={() => { setSelected(null); setIsModalOpen(true); }}
                        className="flex items-center gap-2 px-4 py-2 bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150"
                    >
                        <Plus className="w-5 h-5" /> Add Member
                    </button>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-md p-4 rounded-xl shadow-sm border border-white/50">
                <div className="relative w-full sm:w-96">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary/50"
                    />
                </div>
                <button
                    onClick={() => downloadCSV(filteredData, "members_export.csv")}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
                >
                    <Download className="w-4 h-4" />
                    Export CSV
                </button>
            </div>

            <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden mt-6">
                {loading ? (
                    <div className="p-8 text-center text-gray-500 font-medium">Loading members...</div>
                ) : members.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <Award className="w-12 h-12 mb-4 opacity-50" />
                        <p className="font-medium text-lg">No members found</p>
                        <p className="text-sm mt-1">Click &quot;Add Member&quot; to register your first customer.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <th className="px-6 py-4 font-bold">Name</th>
                                    <th className="px-6 py-4 font-bold">Phone Number</th>
                                    <th className="px-6 py-4 font-bold text-center">Cup Count</th>
                                    <th className="px-6 py-4 font-bold text-center">Wallet</th>
                                    <th className="px-6 py-4 text-center font-bold text-gray-400">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {filteredData.map((member) => (
                                    <tr key={member.id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4 font-bold text-gray-900">{member.name}</td>
                                        <td className="px-6 py-4 text-sm font-medium text-gray-600">{member.phone}</td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="inline-block px-3 py-1 bg-bbc-primary/10 border border-bbc-primary/20 text-bbc-primary font-bold rounded-full text-xs">
                                                {member.cupCount || 0} Cups
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="inline-block px-3 py-1 bg-green-50 border border-green-200 text-green-700 font-bold rounded-full text-xs">
                                                Rp {((member as any).walletBalance || 0).toLocaleString("id-ID")}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-center gap-2 transition-opacity">
                                                <button
                                                    onClick={() => setTopupMember(member)}
                                                    title="Topup Wallet"
                                                    className="p-2 text-gray-400 hover:text-green-600 hover:bg-gray-100 rounded-lg transition-colors"
                                                >
                                                    <Wallet className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => setQrMember(member)}
                                                    title="View / Print QR Card"
                                                    className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors"
                                                >
                                                    <QrCode className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => { setSelected(member); setIsModalOpen(true); }}
                                                    className="p-2 text-gray-400 hover:text-bbc-primary hover:bg-gray-100 rounded-lg transition-colors"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(member.id)}
                                                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <MemberFormModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                initialData={selected}
                onSaved={fetchMembers}
            />

            {qrMember && (
                <QRViewerModal
                    member={qrMember}
                    onClose={() => setQrMember(null)}
                />
            )}

            {/* Topup Wallet Modal */}
            {topupMember && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl flex flex-col overflow-hidden">
                        <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <Wallet className="w-5 h-5 text-green-600" />
                                Topup Wallet
                            </h2>
                            <button onClick={() => setTopupMember(null)} className="p-2 hover:bg-gray-100 rounded-full">
                                <X className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="text-center p-3 bg-gray-50 rounded-xl">
                                <p className="font-bold text-gray-900">{topupMember.name}</p>
                                <p className="text-sm text-gray-500">{topupMember.phone}</p>
                                <p className="text-xs font-semibold text-green-600 mt-1">
                                    Current Balance: Rp {((topupMember as any).walletBalance || 0).toLocaleString("id-ID")}
                                </p>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">Topup Amount (Rp)</label>
                                <input
                                    type="number" min="0" step="5000"
                                    value={topupAmount}
                                    onChange={e => setTopupAmount(e.target.value)}
                                    placeholder="50000"
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">Note (optional)</label>
                                <input
                                    type="text"
                                    value={topupNote}
                                    onChange={e => setTopupNote(e.target.value)}
                                    placeholder="Cash topup, promo, etc."
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                                />
                            </div>
                            <button
                                onClick={handleTopup}
                                disabled={!topupAmount || Number(topupAmount) <= 0}
                                className="w-full py-3 bg-green-600 text-white rounded-lg font-bold hover:bg-green-700 transition-colors disabled:opacity-50"
                            >
                                Confirm Topup
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
