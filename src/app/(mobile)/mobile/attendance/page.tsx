"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, MapPin, ArrowLeft, RefreshCw, Upload } from "lucide-react";
import Link from "next/link";
import { useAlert } from "@/components/ui/AlertContext";

type Employee = { id: string; name: string; role: string; position: string; wageType: string };
type ShiftTemplate = {
  id: string; name: string; positionType: string; dayType: string;
  startTime: string; endTime: string; isActive: boolean;
};

const isSunday = () => new Date().getDay() === 0;
const isFriSatSun = () => { const d = new Date().getDay(); return d === 0 || d === 5 || d === 6; };
const isWeekday = () => new Date().getDay() !== 0; // Mon-Sat in the system
const isFulltime = (emp: Employee | undefined) =>
  emp ? emp.position !== "PARTTIME" && emp.wageType !== "PER_SHIFT" : false;

export default function AttendancePage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shiftTemplates, setShiftTemplates] = useState<ShiftTemplate[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [selectedShiftType, setSelectedShiftType] = useState("");

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);

  const [loading, setLoading] = useState(false);
  const { showAlert } = useAlert();

  const selectedEmployee = employees.find(e => e.id === selectedEmployeeId);

  // Filter shift templates by employee position + current day
  const availableShifts = shiftTemplates.filter(t => {
    const isPT = selectedEmployee ? !isFulltime(selectedEmployee) : false;
    const isFT = selectedEmployee ? isFulltime(selectedEmployee) : false;
    const day = new Date().getDay();
    const isMonThu = day >= 1 && day <= 4;
    const isMonSat = day >= 1 && day <= 6;

    if (t.positionType === "FULLTIME" && isPT) return false;
    if (t.positionType === "PARTTIME" && isFT) return false;

    if (t.dayType === "SUNDAY" && !isSunday()) return false;

    if (t.dayType === "WEEKDAY") {
      if (t.positionType === "FULLTIME") {
        if (!isMonSat) return false; // FT WEEKDAY = Mon-Sat
      } else {
        if (!isMonThu) return false; // PT WEEKDAY = Mon-Thu (Sore PT, Middle)
      }
    }

    if (t.dayType === "WEEKEND") {
      if (t.positionType === "PARTTIME") {
        if (!isFriSatSun()) return false; // PT WEEKEND = Fri-Sun (Malam PT)
      } else {
        if (!isSunday()) return false; // FT WEEKEND = Sunday
      }
    }

    return true;
  });

  const isReady = selectedEmployeeId && selectedShiftType;

  // Wire stream to video element whenever it becomes visible
  useEffect(() => {
    if (isReady && stream && videoRef.current && !videoRef.current.srcObject) {
      videoRef.current.srcObject = stream;
    }
  }, [isReady, stream]);

  useEffect(() => {
    Promise.all([
      fetch("/api/employees").then(r => r.json()),
      fetch("/api/shift-templates").then(r => r.json()),
    ]).then(([emps, templates]) => {
      setEmployees(emps);
      setShiftTemplates(templates.filter((t: ShiftTemplate) => t.isActive));
    }).catch(console.error);

    let activeStream: MediaStream | null = null;
    let isUnmounted = false;

    const initCamera = async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        if (isUnmounted) { mediaStream.getTracks().forEach(t => t.stop()); return; }
        activeStream = mediaStream;
        setStream(mediaStream);
        streamRef.current = mediaStream;
        if (videoRef.current) videoRef.current.srcObject = mediaStream;
      } catch (err) {
        console.error("[Camera] access denied", err);
        showAlert("Akses kamera ditolak atau kamera tidak ditemukan.", { type: "error" });
      }
    };

    initCamera();

    return () => {
      isUnmounted = true;
      if (activeStream) activeStream.getTracks().forEach(t => t.stop());
      if (streamRef.current && streamRef.current !== activeStream) streamRef.current.getTracks().forEach(t => t.stop());
      if (stream) stream.getTracks().forEach(t => t.stop());
      navigator.mediaDevices.getUserMedia({ video: true }).then(s => s.getTracks().forEach(t => t.stop())).catch(() => {});
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      const MAX_WIDTH = 480;
      const scale = Math.min(1, MAX_WIDTH / videoRef.current.videoWidth);
      canvasRef.current.width = videoRef.current.videoWidth * scale;
      canvasRef.current.height = videoRef.current.videoHeight * scale;
      ctx?.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
      setPhoto(canvasRef.current.toDataURL("image/jpeg", 0.7));
    }
  };

  const getLocation = () => {
    setLoading(true);
    if (!navigator.geolocation) {
      showAlert("Geolocation tidak didukung di browser ini.", { type: "error" });
      setLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLocation({ lat, lng });
        setLoading(false);
        const CAFE_LAT = -6.29054877320715;
        const CAFE_LNG = 106.63303639560576;
        const R = 6371e3;
        const dLat = (CAFE_LAT - lat) * Math.PI / 180;
        const dLon = (CAFE_LNG - lng) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat * Math.PI / 180) * Math.cos(CAFE_LAT * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
        const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        if (distance > 100) showAlert(`Perhatian: Posisi Anda > 100m dari Cafe (${Math.round(distance)}m). Absensi akan ditandai.`, { type: "warning" });
      },
      (err) => { showAlert("Gagal mendapatkan lokasi: " + err.message, { type: "error" }); setLoading(false); },
      { enableHighAccuracy: true }
    );
  };

  const submitAttendance = async (type: "CLOCK_IN" | "CLOCK_OUT") => {
    if (!selectedEmployeeId || !selectedShiftType || !photo || !location) {
      showAlert("Harap pilih karyawan, shift, ambil foto dan pastikan lokasi terkunci.", { type: "error" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: selectedEmployeeId,
          type,
          shiftType: selectedShiftType,
          latitude: location.lat,
          longitude: location.lng,
          photoUrl: photo,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal merekam absensi");
      }
      showAlert(`Berhasil ${type === "CLOCK_IN" ? "Clock In" : "Clock Out"}!`, { type: "success" });
      setTimeout(() => {
        setSelectedEmployeeId("");
        setSelectedShiftType("");
        setPhoto(null);
        setLocation(null);
      }, 3000);
    } catch (err: any) {
      showAlert(err.message || "Gagal merekam absensi", { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 max-w-md mx-auto relative shadow-lg">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/mobile/tools" className="mr-4 p-1 hover:bg-white/20 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Kehadiran (Absensi)</h1>
          <p className="text-xs opacity-80">Clock In / Clock Out</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
        {/* Step 1: Select employee + shift */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4">
          <h2 className="font-bold text-gray-800 text-sm uppercase tracking-wide">Pilih Karyawan & Shift</h2>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Karyawan</label>
            <select
              value={selectedEmployeeId}
              onChange={e => {
                setSelectedEmployeeId(e.target.value);
                // Clear shift selection when employee changes (availability may differ)
                setSelectedShiftType("");
                if (e.target.value) getLocation();
              }}
              className="w-full border border-gray-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-bbc-primary bg-gray-50"
            >
              <option value="">-- Pilih nama --</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Tipe Shift</label>
            <select
              value={selectedShiftType}
              onChange={e => setSelectedShiftType(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-bbc-primary bg-gray-50"
            >
              <option value="">-- Pilih shift --</option>
              {availableShifts.map(st => (
                <option key={st.id} value={st.name}>{st.name} ({st.startTime}–{st.endTime})</option>
              ))}
            </select>
            {availableShifts.length === 0 && selectedEmployeeId && (
              <p className="text-[10px] text-orange-500 mt-1">Tidak ada shift tersedia untuk hari ini.</p>
            )}
            {isSunday() && selectedEmployee && !isFulltime(selectedEmployee) && (
              <p className="text-[10px] text-orange-500 mt-1">Overtime hanya untuk karyawan Fulltime.</p>
            )}
          </div>
        </div>

        {isReady && (
          <>
            {/* Camera Area */}
            <div className="bg-black rounded-2xl overflow-hidden relative aspect-[3/4] flex items-center justify-center">
              {!photo ? (
                <>
                  <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                  <button
                    onClick={capturePhoto}
                    className="absolute bottom-6 left-1/2 -translate-x-1/2 w-16 h-16 bg-white rounded-full border-4 border-gray-300 flex items-center justify-center shadow-xl active:scale-95 transition-transform"
                  >
                    <Camera className="text-black w-6 h-6" />
                  </button>
                </>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo} alt="Selfie" className="w-full h-full object-cover" />
                  <button
                    onClick={() => setPhoto(null)}
                    className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 bg-white/90 text-black rounded-full font-bold shadow-xl flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" /> Ulangi
                  </button>
                </>
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>

            {/* Location Status */}
            <div className="bg-white p-3 rounded-xl border border-gray-100 flex items-center gap-3">
              <div className={`p-2 rounded-full ${location ? "bg-green-100 text-green-600" : "bg-orange-100 text-orange-600"}`}>
                <MapPin className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold">{location ? "Lokasi Terkunci" : "Mencari Lokasi..."}</p>
                <p className="text-[10px] text-gray-500">
                  {location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : "Pastikan GPS aktif."}
                </p>
              </div>
              {!location && (
                <button onClick={getLocation} className="text-xs bg-gray-100 px-3 py-1 rounded font-medium">
                  Coba Lagi
                </button>
              )}
            </div>

            {/* Action Button */}
            <div className="mt-2">
              <button
                disabled={loading || !photo || !location}
                onClick={() => submitAttendance("CLOCK_IN")}
                className="w-full bg-green-500 text-white p-4 rounded-xl font-bold flex flex-col items-center justify-center disabled:opacity-50 active:scale-95 transition-transform"
              >
                <Upload className="w-6 h-6 mb-1" /> CLOCK IN
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
