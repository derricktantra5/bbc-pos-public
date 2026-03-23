"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, MapPin, RefreshCw, Upload } from "lucide-react";
import PosPageHeader from "@/components/pos/PosPageHeader";
import { useAlert } from "@/components/ui/AlertContext";

export default function AttendancePage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [selectedPin, setSelectedPin] = useState("");
  const [employee, setEmployee] = useState<any | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  
  const [loading, setLoading] = useState(false);
  const { showAlert } = useAlert();

  useEffect(() => {
    console.log("[Camera] Mounting component, initializing camera...");
    fetch("/api/employees")
      .then(res => res.json())
      .then(data => setEmployees(data))
      .catch(console.error);

    let activeStream: MediaStream | null = null;
    let isUnmounted = false;

    const initCamera = async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        console.log("[Camera] Source stream acquired:", mediaStream.id);
        
        if (isUnmounted) {
           console.log("[Camera] Component was already unmounted while waiting for permissions. Stopping stream.", mediaStream.id);
           mediaStream.getTracks().forEach(track => track.stop());
           return;
        }
        
        activeStream = mediaStream;
        setStream(mediaStream);
        streamRef.current = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        console.error("[Camera] Camera access denied", err);
        showAlert("Akses kamera ditolak atau kamera tidak ditemukan.", { type: "error" });
      }
    };

    initCamera();

    return () => {
      console.log("[Camera] Unmounting component... stopping tracks");
      isUnmounted = true;
      let stopCount = 0;
      if (activeStream) {
        activeStream.getTracks().forEach(track => {
            track.stop();
            stopCount++;
        });
        console.log(`[Camera] Stopped ${stopCount} tracks from activeStream`);
      }
      if (streamRef.current && streamRef.current !== activeStream) {
        streamRef.current.getTracks().forEach(track => {
           track.stop();
        });
      }
      if (stream) {
        stream.getTracks().forEach(track => { track.stop(); });
      }
      navigator.mediaDevices.getUserMedia({ video: true }).then(s => {
         s.getTracks().forEach(t => t.stop());
      }).catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (employee && videoRef.current && stream && !photo) {
      videoRef.current.srcObject = stream;
    }
  }, [employee, stream, photo]);

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      ctx?.drawImage(videoRef.current, 0, 0);
      const dataUrl = canvasRef.current.toDataURL("image/jpeg", 0.7);
      setPhoto(dataUrl);
    }
  };

  const retakePhoto = () => {
    setPhoto(null);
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
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(lat * Math.PI / 180) * Math.cos(CAFE_LAT * Math.PI / 180) *
                  Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;

        if (distance > 100) {
            showAlert(`Perhatian: Posisi Anda > 100m dari Cafe (${Math.round(distance)}m). Absensi akan ditandai.`, { type: "warning" });
        }
      },
      (error) => {
        showAlert("Gagal mendapatkan lokasi: " + error.message, { type: "error" });
        setLoading(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find(emp => emp.id === selectedEmployeeId && emp.pin === selectedPin);
    if (emp) {
      setEmployee(emp);
      getLocation();
    } else {
      showAlert("PIN salah. Coba lagi.", { type: "error" });
      setSelectedPin("");
    }
  };

  const submitAttendance = async (type: "CLOCK_IN" | "CLOCK_OUT") => {
    if (!employee || !photo || !location) {
      showAlert("Harap ambil foto dan pastikan lokasi terkunci.", { type: "error" });
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: employee.id,
          type,
          latitude: location.lat,
          longitude: location.lng,
          photoUrl: photo,
        }),
      });

      if (!res.ok) throw new Error("Gagal merekam absensi");

      showAlert(`Berhasil ${type === "CLOCK_IN" ? "Clock In" : "Clock Out"}!`, { type: "success" });
      setTimeout(() => {
          setEmployee(null);
          setSelectedEmployeeId("");
          setSelectedPin("");
          setPhoto(null);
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
        
        {/* LEFT PANE - State Context */}
        <div className="w-full md:w-[450px] lg:w-[500px] border-r border-gray-200 bg-white flex flex-col h-full flex-shrink-0">
            <div className="p-4 border-b border-gray-100 bg-gray-50/80 flex items-center justify-between">
                <h2 className="font-black text-gray-800 tracking-tight">Karyawan & Profil</h2>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5 md:p-8 space-y-6">
                {/* Status feedback now handled by useAlert modal */}

                {!employee ? (
                    <div>
                        <h2 className="font-bold text-gray-800 mb-6 text-xl">Pilih Nama Anda</h2>
                        <div className="grid grid-cols-2 gap-3">
                            {employees.filter(e => e.role !== "ADMIN").map(emp => {
                                const isSelected = selectedEmployeeId === emp.id;
                                return (
                                    <button 
                                        key={emp.id} 
                                        onClick={() => {setSelectedEmployeeId(emp.id); setSelectedPin("");}}
                                        className={`p-4 border-2 rounded-2xl font-bold transition-colors shadow-sm text-left ${isSelected ? "border-bbc-primary bg-blue-50 text-bbc-primary" : "border-gray-100 bg-white text-gray-700 hover:border-gray-300"}`}
                                    >
                                        {emp.name}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-6">
                        <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100">
                            <p className="text-gray-500 text-sm font-bold mb-1 tracking-widest uppercase">Halo,</p>
                            <h2 className="text-3xl font-black text-bbc-primary mb-3">{employee.name}</h2>
                            <span className="inline-block px-4 py-1.5 bg-white text-gray-700 text-[10px] rounded-full font-black shadow-sm border border-gray-200 uppercase tracking-widest">{employee.role}</span>
                        </div>

                        <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100 flex items-center gap-4">
                            <div className={`p-3 rounded-full shadow-sm ${location ? "bg-green-100 text-green-600 border border-green-200" : "bg-orange-100 text-orange-600 border border-orange-200"}`}>
                                <MapPin className="w-6 h-6" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-gray-800 mb-1 leading-none">{location ? "Lokasi Terkunci" : "Mencari Lokasi GPS..."}</p>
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

                        {/* Action Buttons */}
                        <div className="grid grid-cols-2 gap-4 mt-6">
                            <button 
                                disabled={loading || !photo || !location}
                                onClick={() => submitAttendance("CLOCK_IN")}
                                className="bg-green-500 text-white p-6 rounded-3xl font-black text-lg flex flex-col items-center justify-center disabled:opacity-40 active:scale-95 transition-all shadow-md hover:bg-green-600"
                            >
                                <Upload className="w-8 h-8 mb-3" /> CLOCK IN
                            </button>
                            <button 
                                disabled={loading || !photo || !location}
                                onClick={() => submitAttendance("CLOCK_OUT")}
                                className="bg-red-500 text-white p-6 rounded-3xl font-black text-lg flex flex-col items-center justify-center disabled:opacity-40 active:scale-95 transition-all shadow-md hover:bg-red-600"
                            >
                                <Upload className="w-8 h-8 mb-3 rotate-180" /> CLOCK OUT
                            </button>
                        </div>
                        
                        {!photo && <p className="text-xs text-center font-bold text-red-500 animate-pulse mt-4">Penting: Ambil foto wajah di panel kanan lebih dulu.</p>}
                        {loading && <p className="text-xs text-center font-bold text-gray-500 mt-4">Memproses Absensi...</p>}
                    </div>
                )}
            </div>
        </div>

        {/* RIGHT PANE - Action Canvas (PIN / Camera) */}
        <div className="flex-1 bg-gray-50/50 flex flex-col h-full overflow-hidden p-6 md:p-8 lg:p-12 relative">
            {!employee ? (
                <div className="w-full max-w-md mx-auto h-full flex flex-col justify-center">
                    {!selectedEmployeeId ? (
                        <div className="text-center opacity-40">
                            <h3 className="font-black text-3xl text-gray-400 mb-2">POS Security</h3>
                            <p className="font-bold text-gray-500 text-sm">Pilih nama Anda di panel kiri untuk memasukkan PIN.</p>
                        </div>
                    ) : (
                        <form onSubmit={handlePinSubmit} className="flex flex-col items-center bg-white p-10 rounded-3xl shadow-xl shadow-gray-200/50 border border-gray-100 animate-in fade-in slide-in-from-right-8 duration-300">
                            <div className="w-16 h-16 bg-blue-50 text-bbc-primary border border-blue-100 shadow-sm rounded-full flex items-center justify-center mb-6">
                                <span className="font-black text-3xl mb-1">*</span>
                            </div>
                            <p className="text-center text-sm font-bold tracking-widest uppercase text-gray-400 mb-6">Enter 4-Digit Security PIN</p>
                            <input
                                type="password"
                                pattern="[0-9]*"
                                inputMode="numeric"
                                maxLength={4}
                                value={selectedPin}
                                onChange={(e) => setSelectedPin(e.target.value)}
                                placeholder="****"
                                className="w-full text-center text-6xl tracking-[0.5em] font-mono border-b-4 border-gray-200 focus:border-bbc-primary outline-none py-4 mb-10 bg-transparent text-gray-800 transition-colors"
                                required
                                autoFocus
                            />
                            <div className="flex gap-4 w-full">
                                <button type="button" onClick={() => { setSelectedEmployeeId(""); setSelectedPin(""); }} className="flex-1 bg-gray-50 text-gray-500 border border-gray-200 py-5 rounded-2xl font-black hover:bg-gray-100 transition tracking-widest text-sm uppercase">
                                    BATAL
                                </button>
                                <button type="submit" className="flex-[2] bg-black text-white py-5 rounded-2xl font-black hover:bg-gray-900 transition shadow-lg active:scale-95 tracking-widest text-sm uppercase">
                                    UNLOCK
                                </button>
                            </div>
                        </form>
                    )}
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
                                <img src={photo} alt="Selfie" className="w-full h-full object-cover" />
                                <div className="absolute inset-0 border-[16px] border-black/10 pointer-events-none rounded-[2rem]" />
                                <button 
                                    onClick={retakePhoto}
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
