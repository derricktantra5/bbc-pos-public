"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, MapPin, RefreshCw, Upload } from "lucide-react";
import PosPageHeader from "@/components/pos/PosPageHeader";
import { useAlert } from "@/components/ui/AlertContext";

type Employee = { id: string; name: string; role: string; positionType?: string };
type ShiftTemplate = {
  id: string; name: string; positionType: string; dayType: string;
  startTime: string; endTime: string; isActive: boolean;
};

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

  const selectedEmployee = employees.find(e => e.id === selectedEmployeeId) ?? null;
  const isReady = selectedEmployeeId && selectedShiftType;

  // Filter shift templates based on employee position and current day
  const filteredShifts = (() => {
    const now = new Date();
    const day = now.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
    const isSunday = day === 0;
    const isMonThu = day >= 1 && day <= 4;
    const isFriSatSun = day === 0 || day === 5 || day === 6;
    const isMonSat = day >= 1 && day <= 6;

    const empRole = selectedEmployee?.role?.toUpperCase() || "";
    const isPartTime = empRole === "PARTTIME" || empRole === "PART_TIME" || empRole === "PART-TIME";
    const isFullTime = !isPartTime;

    return shiftTemplates.filter(t => {
      // Position filter
      if (t.positionType === "FULLTIME" && isPartTime) return false;
      if (t.positionType === "PARTTIME" && isFullTime) return false;

      // Day filter
      if (t.dayType === "SUNDAY" && !isSunday) return false;

      if (t.dayType === "WEEKDAY") {
        if (t.positionType === "FULLTIME") {
          // Fulltime WEEKDAY = Mon-Sat
          if (!isMonSat) return false;
        } else {
          // Part-time WEEKDAY = Mon-Thu only (Sore PT, Middle)
          if (!isMonThu) return false;
        }
      }

      if (t.dayType === "WEEKEND") {
        if (t.positionType === "PARTTIME") {
          // Part-time WEEKEND = Fri-Sun (Malam PT)
          if (!isFriSatSun) return false;
        } else {
          // Fulltime WEEKEND = Sunday only
          if (!isSunday) return false;
        }
      }

      return true;
    });
  })();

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
        console.error("[Camera] Camera access denied", err);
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

  useEffect(() => {
    if (isReady && videoRef.current && stream && !photo) {
      videoRef.current.srcObject = stream;
    }
  }, [isReady, stream, photo]);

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
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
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
      (error) => { showAlert("Gagal mendapatkan lokasi: " + error.message, { type: "error" }); setLoading(false); },
      { enableHighAccuracy: true }
    );
  };

  const handleSelectEmployee = (empId: string) => {
    setSelectedEmployeeId(empId);
    setPhoto(null);
    if (empId) getLocation();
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
    <div className="flex flex-col h-full bg-gray-50">
      <PosPageHeader
        title="Kehadiran (Absensi)"
        subtitle="Clock In / Clock Out Karyawan"
      />

      <div className="flex-1 overflow-hidden flex flex-col md:flex-row w-full max-w-none">

        {/* LEFT PANE */}
        <div className="w-full md:w-[450px] lg:w-[500px] border-r border-gray-200 bg-white flex flex-col h-full flex-shrink-0">
          <div className="p-4 border-b border-gray-100 bg-gray-50/80">
            <h2 className="font-black text-gray-800 tracking-tight">Karyawan & Shift</h2>
          </div>

          <div className="flex-1 overflow-y-auto p-5 md:p-8 space-y-6">
            {/* Employee selector */}
            <div>
              <h3 className="font-bold text-gray-700 mb-3 text-sm uppercase tracking-wide">Pilih Nama</h3>
              <div className="grid grid-cols-2 gap-3">
                {employees.filter(e => e.role !== "ADMIN").map(emp => {
                  const isSelected = selectedEmployeeId === emp.id;
                  return (
                    <button
                      key={emp.id}
                      onClick={() => handleSelectEmployee(emp.id)}
                      className={`p-4 border-2 rounded-2xl font-bold transition-colors shadow-sm text-left ${isSelected ? "border-bbc-primary bg-blue-50 text-bbc-primary" : "border-gray-100 bg-white text-gray-700 hover:border-gray-300"}`}
                    >
                      {emp.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Shift selector — filtered by employee position & day */}
            <div>
              <h3 className="font-bold text-gray-700 mb-3 text-sm uppercase tracking-wide">Pilih Shift</h3>
              {filteredShifts.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">Tidak ada shift yang tersedia untuk hari ini.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredShifts.map(st => {
                    const isSelected = selectedShiftType === st.name;
                    return (
                      <button
                        key={st.id}
                        onClick={() => setSelectedShiftType(st.name)}
                        className={`p-4 border-2 rounded-2xl font-bold transition-colors shadow-sm text-center ${isSelected ? "border-bbc-primary bg-blue-50 text-bbc-primary" : "border-gray-100 bg-white text-gray-700 hover:border-gray-300"}`}
                      >
                        <span className="block text-sm">{st.name}</span>
                        <span className="block text-[10px] font-medium text-gray-400 mt-1">{st.startTime} – {st.endTime}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {isReady && selectedEmployee && (
              <div className="space-y-4">
                {/* Profile card */}
                <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100">
                  <p className="text-gray-500 text-xs font-bold mb-1 tracking-widest uppercase">Halo,</p>
                  <h2 className="text-2xl font-black text-bbc-primary mb-1">{selectedEmployee.name}</h2>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{selectedShiftType}</p>
                </div>

                {/* Location */}
                <div className="bg-gray-50 p-4 rounded-3xl border border-gray-100 flex items-center gap-4">
                  <div className={`p-3 rounded-full shadow-sm ${location ? "bg-green-100 text-green-600 border border-green-200" : "bg-orange-100 text-orange-600 border border-orange-200"}`}>
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-gray-800 leading-none">{location ? "Lokasi Terkunci" : "Mencari Lokasi GPS..."}</p>
                    <p className="text-[11px] font-mono font-bold text-gray-500 mt-1">
                      {location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : "Pastikan GPS browser diizinkan."}
                    </p>
                  </div>
                  {!location && (
                    <button onClick={getLocation} className="text-[10px] uppercase tracking-widest bg-white border border-gray-200 shadow-sm px-4 py-2 rounded-lg font-black hover:bg-gray-50 active:scale-95 transition-all">
                      RETRY
                    </button>
                  )}
                </div>

                {/* Clock In button */}
                <button
                  disabled={loading || !photo || !location}
                  onClick={() => submitAttendance("CLOCK_IN")}
                  className="w-full bg-green-500 text-white p-6 rounded-3xl font-black text-lg flex flex-col items-center justify-center disabled:opacity-40 active:scale-95 transition-all shadow-md hover:bg-green-600"
                >
                  <Upload className="w-8 h-8 mb-3" /> CLOCK IN
                </button>
                {!photo && <p className="text-xs text-center font-bold text-red-500 animate-pulse">Ambil foto wajah di panel kanan lebih dulu.</p>}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANE - Camera */}
        <div className="flex-1 bg-gray-50/50 flex flex-col h-full overflow-hidden p-6 md:p-8 lg:p-12 relative">
          {!isReady ? (
            <div className="w-full h-full flex items-center justify-center opacity-30">
              <div className="text-center">
                <Camera className="w-16 h-16 text-gray-400 mx-auto mb-3" />
                <p className="font-black text-gray-400 text-lg">Pilih nama & shift di panel kiri</p>
              </div>
            </div>
          ) : (
            <div className="w-full h-full max-w-3xl mx-auto flex flex-col">
              <div className="flex justify-between items-center mb-6">
                <p className="text-lg font-black text-gray-800 tracking-tight">Camera / Verifikasi Wajah</p>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Live Capture</p>
              </div>

              <div className="bg-black rounded-[2rem] overflow-hidden relative w-full flex-1 min-h-[400px] flex items-center justify-center shadow-2xl shadow-gray-200/50">
                {!photo ? (
                  <>
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                    <div className="absolute inset-0 border-[16px] border-black/10 pointer-events-none rounded-[2rem]" />
                    <button
                      onClick={capturePhoto}
                      className="absolute bottom-10 left-1/2 -translate-x-1/2 w-20 h-20 bg-white rounded-full border-[6px] border-gray-300 flex items-center justify-center shadow-2xl active:scale-90 transition-transform hover:bg-gray-100"
                    >
                      <Camera className="text-black w-8 h-8" />
                    </button>
                  </>
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo} alt="Selfie" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 border-[16px] border-black/10 pointer-events-none rounded-[2rem]" />
                    <button
                      onClick={() => setPhoto(null)}
                      className="absolute bottom-10 left-1/2 -translate-x-1/2 px-8 py-4 bg-white text-black rounded-full font-black shadow-2xl flex items-center gap-3 hover:bg-gray-100 active:scale-95 transition-all text-sm uppercase tracking-widest"
                    >
                      <RefreshCw className="w-5 h-5" /> Retake Photo
                    </button>
                  </>
                )}
                <canvas ref={canvasRef} className="hidden" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
