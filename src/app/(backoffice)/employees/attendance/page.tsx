"use client";

import { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import { format } from "date-fns";
import { MapPin, Image as ImageIcon , Search, Download } from "lucide-react";

export default function AttendanceReviewPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    
    const filteredData = records.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );


  // Modal State
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/attendance")
      .then(res => res.json())
      .then(data => {
        setRecords(data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Log Kehadiran (Absensi)</h1>
          <p className="text-gray-500 text-sm mt-1">Pantau Clock In / Clock Out karyawan secara real-time berdasarkan titik GPS dan foto Selfie.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Karyawan</th>
                <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Tanggal & Waktu</th>
                <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Tipe</th>
                <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Lokasi / GPS</th>
                <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider text-center">Bukti Selfie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/50">
              {loading ? (
                <tr><td colSpan={5} className="p-4 text-center text-gray-500">Memuat data...</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={5} className="p-4 text-center text-gray-500">Belum ada absen terekam hari ini.</td></tr>
              ) : records.map((rec) => (
                <tr key={rec.id} className="hover:bg-white/60 transition-colors">
                  <td className="p-4">
                    <p className="font-bold text-gray-900">{rec.employee.name}</p>
                    <p className="text-xs text-gray-500">{rec.employee.role}</p>
                  </td>
                  <td className="p-4">
                    <p className="text-sm font-medium text-gray-900">{format(new Date(rec.timestamp), "dd MMM yyyy")}</p>
                    <p className="text-xs text-gray-500">{format(new Date(rec.timestamp), "HH:mm:ss")}</p>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                        rec.type === "CLOCK_IN" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                      }`}>
                        {rec.type.replace("_", " ")}
                      </span>
                      {rec.isOutOfRange && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-orange-100 text-orange-700 whitespace-nowrap">
                          ⚠️ Luar Radius
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-4">
                    <a 
                      href={`https://maps.google.com/?q=${rec.latitude},${rec.longitude}`} 
                      target="_blank" 
                      className="inline-flex items-center text-xs font-medium text-bbc-primary hover:text-bbc-primary/80 bg-bbc-primary/10 px-3 py-1 rounded-md transition"
                    >
                      <MapPin className="w-3 h-3 mr-1" />
                      Lihat di Peta
                    </a>
                  </td>
                  <td className="p-4 text-center">
                    {rec.photoUrl ? (
                      <button 
                        onClick={() => setSelectedPhoto(rec.photoUrl)}
                        className="p-2 border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-600 transition"
                      >
                        <ImageIcon className="w-5 h-5 mx-auto" />
                      </button>
                    ) : (
                      <span className="text-xs text-gray-400">Tidak ada foto</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedPhoto(null)}>
          <div className="bg-white rounded-xl shadow-2xl p-2 max-w-sm w-full relative" onClick={e => e.stopPropagation()}>
            <img src={selectedPhoto} alt="Selfie Absen" className="w-full rounded-lg" />
            <button 
              onClick={() => setSelectedPhoto(null)} 
              className="mt-3 w-full bg-red-50 text-red-600 p-2 rounded-lg font-bold hover:bg-red-100"
            >
              Tutup Foto
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
