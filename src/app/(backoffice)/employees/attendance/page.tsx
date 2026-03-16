"use client";

import { useEffect, useState } from "react";
import { downloadCSV } from "@/lib/exportCsv";
import DateRangePicker, { DateRange } from "@/components/ui/DateRangePicker";
import { startOfMonth, endOfMonth, format } from "date-fns";
import { MapPin, Image as ImageIcon , Search, Download } from "lucide-react";

export default function AttendanceReviewPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [dateRange, setDateRange] = useState<DateRange>({
        from: startOfMonth(new Date()),
        to: endOfMonth(new Date())
    });
    
    const filteredData = records.filter((item: any) => 
        Object.values(item).some(val => 
            val !== null && val !== undefined && String(val).toLowerCase().includes(searchQuery.toLowerCase())
        )
    );


  // Modal State
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/attendance?from=${format(dateRange.from || new Date(), 'yyyy-MM-dd')}&to=${format(dateRange.to || new Date(), 'yyyy-MM-dd')}`)
      .then(res => res.json())
      .then(data => {
        setRecords(data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [dateRange]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div className="flex-1">
          <h1 className="text-3xl font-bold font-open-sauce text-bbc-primary">Log Kehadiran (Absensi)</h1>
          <p className="text-gray-500 text-sm mt-1">Pantau Clock In / Clock Out karyawan secara real-time berdasarkan titik GPS dan foto Selfie.</p>
        </div>
        <div className="flex gap-4">
          <DateRangePicker value={dateRange} onChange={setDateRange} align="right" />
        </div>
      </div>

      <div className="bg-white bg-texture-light ring-1 ring-gray-200 shadow-sm rounded-xl overflow-hidden mt-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 bg-texture-light border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider">
                <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider">Karyawan</th>
                <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider">Tanggal & Waktu</th>
                <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider">Tipe</th>
                <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider">Lokasi / GPS</th>
                <th className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider text-center">Bukti Selfie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {loading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500">Memuat data...</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500">Belum ada absen terekam hari ini.</td></tr>
              ) : records.map((rec) => (
                <tr key={rec.id} className="hover:bg-gray-50 transition-colors group">
                  <td className="px-6 py-4">
                    <p className="font-bold text-gray-900">{rec.employee.name}</p>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">{rec.employee.role}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm font-bold text-gray-900">{format(new Date(rec.timestamp), "dd MMM yyyy")}</p>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">{format(new Date(rec.timestamp), "HH:mm:ss")}</p>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                        rec.type === "CLOCK_IN" ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"
                      }`}>
                        {rec.type.replace("_", " ")}
                      </span>
                      {rec.isOutOfRange && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-orange-100 text-orange-700 whitespace-nowrap mt-1">
                          ⚠️ Luar Radius
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <a 
                      href={`https://maps.google.com/?q=${rec.latitude},${rec.longitude}`} 
                      target="_blank" 
                      className="inline-flex items-center text-xs font-bold text-bbc-primary hover:text-bbc-primary/80 bg-bbc-primary/10 px-3 py-1.5 rounded-md transition border border-bbc-primary/20"
                    >
                      <MapPin className="w-3.5 h-3.5 mr-1.5" />
                      Lihat di Peta
                    </a>
                  </td>
                  <td className="px-6 py-4 text-center flex justify-center">
                    {rec.photoUrl ? (
                      <button 
                        onClick={() => setSelectedPhoto(rec.photoUrl)}
                        className="p-2 border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-bbc-primary transition group-hover:bg-white"
                      >
                        <ImageIcon className="w-5 h-5" />
                      </button>
                    ) : (
                      <span className="text-xs text-gray-400 font-medium">Tidak ada foto</span>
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
