"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, MapPin, CheckCircle, ArrowLeft, RefreshCw, Upload } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export default function AttendancePage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedPin, setSelectedPin] = useState("");
  const [employee, setEmployee] = useState<any | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ text: "", type: "" });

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
        setMsg({ text: "Akses kamera ditolak atau kamera tidak ditemukan.", type: "error" });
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
           console.log("[Camera] Stopped additional tracks from streamRef");
        });
      }
      if (stream) {
        stream.getTracks().forEach(track => {
            track.stop();
            console.log("[Camera] Stopped additional tracks from state stream");
        });
      }
      // Global fallback attempt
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

  const startCamera = async () => {
    // Keep this if needed for manual retries
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      setStream(mediaStream);
      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error("Camera access denied", err);
      setMsg({ text: "Akses kamera ditolak atau kamera tidak ditemukan.", type: "error" });
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
  };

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
      setMsg({ text: "Geolocation tidak didukung di browser ini.", type: "error" });
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setLocation({ lat, lng });
        setLoading(false);

        // Calculate distance to Cafe purely for UI warning
        const CAFE_LAT = -6.29054877320715;
        const CAFE_LNG = 106.63303639560576;
        const R = 6371e3; // meters
        const dLat = (CAFE_LAT - lat) * Math.PI / 180;
        const dLon = (CAFE_LNG - lng) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(lat * Math.PI / 180) * Math.cos(CAFE_LAT * Math.PI / 180) *
                  Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;

        if (distance > 100) {
            setMsg({ text: `Perhatian: Posisi Anda > 100m dari Cafe (${Math.round(distance)}m). Absensi akan ditandai.`, type: "error" });
        }
      },
      (error) => {
        setMsg({ text: "Gagal mendapatkan lokasi: " + error.message, type: "error" });
        setLoading(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find(emp => emp.pin === selectedPin);
    if (emp) {
      setEmployee(emp);
      setMsg({ text: "", type: "" });
      getLocation(); // Auto trigger location when logged in
    } else {
      setMsg({ text: "PIN tidak ditemukan", type: "error" });
    }
  };

  const submitAttendance = async (type: "CLOCK_IN" | "CLOCK_OUT") => {
    if (!employee || !photo || !location) {
      setMsg({ text: "Harap ambil foto dan pastikan lokasi terkunci.", type: "error" });
      return;
    }

    setLoading(true);
    setMsg({ text: "", type: "" });

    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: employee.id,
          type,
          latitude: location.lat,
          longitude: location.lng,
          photoUrl: photo, // Usually you'd upload this to S3/Cloudinary first, but for MVP we store Base64
        }),
      });

      if (!res.ok) {
        throw new Error("Gagal merekam absensi");
      }

      setMsg({ text: `Berhasil ${type === "CLOCK_IN" ? "Clock In" : "Clock Out"}!`, type: "success" });
      
      // Reset after 3 seconds
      setTimeout(() => {
        setEmployee(null);
        setSelectedPin("");
        setPhoto(null);
        setMsg({ text: "", type: "" });
      }, 3000);

    } catch (err: any) {
      setMsg({ text: err.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 relative">
      <header className="bg-bbc-primary text-white p-4 flex items-center shadow-md shrink-0">
        <Link href="/pos" className="mr-4 p-1 hover:bg-white/20 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-none">Kehadiran (Absensi)</h1>
          <p className="text-xs opacity-80">Clock In / Clock Out</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 md:p-8 flex items-center justify-center">
        <div className="w-full max-w-5xl flex flex-col gap-4">
          {msg.text && (
            <div className={`p-4 rounded-xl text-sm font-medium flex items-center shadow-sm w-full max-w-md mx-auto ${msg.type === "error" ? "bg-red-50 border border-red-200 text-red-700" : "bg-green-50 border border-green-200 text-green-700"}`}>
              <CheckCircle className="w-5 h-5 mr-3 shrink-0" /> {msg.text}
            </div>
          )}

          {!employee ? (
            <form onSubmit={handlePinSubmit} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 mx-auto w-full max-w-md">
              <h2 className="text-center font-bold text-gray-800 mb-8 text-xl">Masukkan PIN Karyawan</h2>
              <input
                type="password"
                pattern="[0-9]*"
                inputMode="numeric"
                value={selectedPin}
                onChange={(e) => setSelectedPin(e.target.value)}
                placeholder="****"
                className="w-full text-center text-4xl tracking-widest border-b-2 border-gray-300 focus:border-bbc-primary outline-none py-2 mb-8 bg-transparent"
                required
              />
              <button type="submit" className="w-full bg-black text-white p-4 rounded-xl font-bold text-lg hover:bg-gray-800 transition shadow-lg active:scale-95">
                Lanjutkan
              </button>
            </form>
          ) : (
            <div className="flex flex-col md:flex-row gap-6 md:gap-8 bg-white p-4 md:p-8 rounded-3xl shadow-sm border border-gray-100">
              
              {/* Left Column: Info & Actions */}
              <div className="flex-1 flex flex-col gap-6">
                <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 text-center">
                  <p className="text-gray-500 text-sm font-medium mb-1">Halo,</p>
                  <h2 className="text-2xl font-bold text-bbc-primary mb-2">{employee.name}</h2>
                  <span className="inline-block px-4 py-1.5 bg-white text-gray-700 text-xs rounded-full font-bold shadow-sm border border-gray-200 uppercase tracking-wider">{employee.role}</span>
                </div>

                {/* Location Status */}
                <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100 flex items-center gap-4">
                  <div className={`p-3 rounded-full shadow-sm ${location ? "bg-green-100 text-green-600 border border-green-200" : "bg-orange-100 text-orange-600 border border-orange-200"}`}>
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-gray-800 mb-1">{location ? "Lokasi Terkunci" : "Mencari Lokasi..."}</p>
                    <p className="text-[11px] font-mono text-gray-500 bg-gray-100 p-1.5 rounded inline-block">
                      {location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : "Pastikan GPS aktif."}
                    </p>
                  </div>
                  {!location && (
                    <button onClick={getLocation} className="text-xs bg-white border border-gray-200 shadow-sm px-4 py-2 rounded-lg font-bold hover:bg-gray-50 active:scale-95 transition-all">
                      Coba Lagi
                    </button>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-4 mt-auto pt-4">
                  <button 
                    disabled={loading || !photo || !location}
                    onClick={() => submitAttendance("CLOCK_IN")}
                    className="bg-green-500 text-white p-6 rounded-2xl font-bold text-lg flex flex-col items-center justify-center disabled:opacity-50 active:scale-95 transition-all shadow-md hover:bg-green-600"
                  >
                    <Upload className="w-8 h-8 mb-2" /> CLOCK IN
                  </button>
                  <button 
                    disabled={loading || !photo || !location}
                    onClick={() => submitAttendance("CLOCK_OUT")}
                    className="bg-red-500 text-white p-6 rounded-2xl font-bold text-lg flex flex-col items-center justify-center disabled:opacity-50 active:scale-95 transition-all shadow-md hover:bg-red-600"
                  >
                    <Upload className="w-8 h-8 mb-2 rotate-180" /> CLOCK OUT
                  </button>
                </div>
              </div>

              {/* Right Column: Camera */}
              <div className="flex-1 flex flex-col">
                <p className="text-sm font-bold text-gray-700 mb-3 ml-1">Ambil Foto Wajah</p>
                <div className="bg-black rounded-3xl overflow-hidden relative w-full aspect-[3/4] md:aspect-square lg:aspect-[4/3] flex items-center justify-center shadow-inner">
                  {!photo ? (
                    <>
                      <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                      <button 
                        onClick={capturePhoto}
                        className="absolute bottom-8 left-1/2 -translate-x-1/2 w-16 h-16 bg-white rounded-full border-4 border-gray-300 flex items-center justify-center shadow-[0_0_20px_rgba(0,0,0,0.5)] active:scale-90 transition-transform hover:bg-gray-100"
                      >
                        <Camera className="text-black w-6 h-6" />
                      </button>
                    </>
                  ) : (
                    <>
                      <img src={photo} alt="Selfie" className="w-full h-full object-cover" />
                      <button 
                        onClick={retakePhoto}
                        className="absolute bottom-8 left-1/2 -translate-x-1/2 px-6 py-3 bg-white/95 text-black rounded-full font-bold shadow-[0_0_20px_rgba(0,0,0,0.5)] flex items-center gap-2 hover:bg-white active:scale-95 transition-all"
                      >
                        <RefreshCw className="w-5 h-5" /> Ulangi Foto
                      </button>
                    </>
                  )}
                  <canvas ref={canvasRef} className="hidden" />
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  );
}
