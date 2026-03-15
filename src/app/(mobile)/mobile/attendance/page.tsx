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
        {msg.text && (
          <div className={`p-3 rounded-lg text-sm flex items-center ${msg.type === "error" ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
            <CheckCircle className="w-5 h-5 mr-2 shrink-0" /> {msg.text}
          </div>
        )}

        {!employee ? (
          <form onSubmit={handlePinSubmit} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mt-10">
            <h2 className="text-center font-bold text-gray-800 mb-6">Masukkan PIN Karyawan</h2>
            <input
              type="password"
              pattern="[0-9]*"
              inputMode="numeric"
              value={selectedPin}
              onChange={(e) => setSelectedPin(e.target.value)}
              placeholder="****"
              className="w-full text-center text-3xl tracking-widest border-b-2 border-gray-300 focus:border-bbc-primary outline-none py-2 mb-6"
              required
            />
            <button type="submit" className="w-full bg-black text-white p-3 rounded-xl font-bold hover:bg-gray-800 transition">
              Lanjutkan
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 text-center">
              <p className="text-gray-500 text-sm">Halo,</p>
              <h2 className="text-xl font-bold text-bbc-primary">{employee.name}</h2>
              <span className="inline-block mt-1 px-3 py-1 bg-gray-100 text-xs rounded-full font-medium">{employee.role}</span>
            </div>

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
                  <img src={photo} alt="Selfie" className="w-full h-full object-cover" />
                  <button 
                    onClick={retakePhoto}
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

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <button 
                disabled={loading || !photo || !location}
                onClick={() => submitAttendance("CLOCK_IN")}
                className="bg-green-500 text-white p-4 rounded-xl font-bold flex flex-col items-center justify-center disabled:opacity-50 active:scale-95 transition-transform"
              >
                <Upload className="w-6 h-6 mb-1" /> CLOCK IN
              </button>
              <button 
                disabled={loading || !photo || !location}
                onClick={() => submitAttendance("CLOCK_OUT")}
                className="bg-red-500 text-white p-4 rounded-xl font-bold flex flex-col items-center justify-center disabled:opacity-50 active:scale-95 transition-transform"
              >
                <Upload className="w-6 h-6 mb-1 rotate-180" /> CLOCK OUT
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
