"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { X, Camera, CameraOff, QrCode } from "lucide-react";
import jsQR from "jsqr";

export type Member = {
    id: string;
    name: string;
    phone: string;
    cupCount: number;
};

type Props = {
    isOpen: boolean;
    onClose: () => void;
    onApplyMember: (member: Member) => void;
};

export default function QRScannerModal({ isOpen, onClose, onApplyMember }: Props) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const animFrameRef = useRef<number>(0);

    const [cameraActive, setCameraActive] = useState(false);
    const [cameraError, setCameraError] = useState("");
    const [scanning, setScanning] = useState(false);
    const [found, setFound] = useState(false);
    const [statusMsg, setStatusMsg] = useState("Initializing camera...");

    const stopCamera = useCallback(() => {
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop());
            streamRef.current = null;
        }
        setCameraActive(false);
        setScanning(false);
    }, []);

    const scanFrame = useCallback(async () => {
        if (!videoRef.current || !canvasRef.current || found) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (video.readyState !== video.HAVE_ENOUGH_DATA) {
            animFrameRef.current = requestAnimationFrame(scanFrame);
            return;
        }

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
        });

        if (code && code.data) {
            setFound(true);
            setStatusMsg("QR detected! Looking up member...");
            stopCamera();

            const raw = code.data.trim();

            try {
                // Format dari bigbrewcoffee.id/member app: "BUY:{phone}" atau "REDEEM:{phone}"
                if (raw.startsWith("BUY:") || raw.startsWith("REDEEM:")) {
                    const rawPhone = raw.split(":")[1]?.trim() ?? "";
                    // Normalize: 08xxx → 628xxx (DB stores in 62 format)
                    const phone = rawPhone.startsWith("0") ? "62" + rawPhone.slice(1) : rawPhone;
                    const res = await fetch(`/api/members/search?phone=${encodeURIComponent(phone)}`);
                    if (res.ok) {
                        const result = await res.json();
                        // API always returns array now, but handle both for safety
                        const members = Array.isArray(result) ? result : (result?.id ? [result] : []);
                        if (members.length > 0) {
                            onApplyMember(members[0]);
                            if (raw.startsWith("REDEEM:")) {
                                setStatusMsg("Member wants to redeem a reward!");
                                // Beri sedikit waktu agar pesan terbaca sebelum modal ditutup
                                setTimeout(onClose, 800);
                            } else {
                                onClose();
                            }
                        } else {
                            setCameraError("Member not found. Ask them to register at bigbrewcoffee.id/member");
                            setFound(false);
                        }
                    } else {
                        setCameraError("Lookup failed. Please try again.");
                        setFound(false);
                    }
                } else {
                    // Format lama: UUID dari QR card yang digenerate bbc-pos
                    const res = await fetch(`/api/members/scan?qr=${encodeURIComponent(raw)}`);
                    if (res.ok) {
                        const member = await res.json();
                        onApplyMember(member);
                        onClose();
                    } else if (res.status === 404) {
                        setCameraError("Member not found. Invalid or unregistered QR card.");
                        setFound(false);
                    } else {
                        setCameraError("Lookup failed. Please try again.");
                        setFound(false);
                    }
                }
            } catch {
                setCameraError("Network error. Please try again.");
                setFound(false);
            }
        } else {
            animFrameRef.current = requestAnimationFrame(scanFrame);
        }
    }, [found, stopCamera, onApplyMember, onClose]);

    const startCamera = useCallback(async () => {
        setCameraError("");
        setFound(false);
        setStatusMsg("Initializing camera...");
        try {
            // Prefer back camera on tablets/phones for QR scanning
            const constraints: MediaStreamConstraints = {
                video: {
                    facingMode: { ideal: "environment" },
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                },
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            streamRef.current = stream;

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.play();
                setCameraActive(true);
                setScanning(true);
                setStatusMsg("Align QR card within the frame");
            }
        } catch (err) {
            console.error("Camera error:", err);
            if (err instanceof DOMException && err.name === "NotAllowedError") {
                setCameraError("Camera permission denied. Please allow camera access and try again.");
            } else {
                setCameraError("Could not start camera. Make sure no other app is using it.");
            }
        }
    }, []);

    // Start scanning once video is playing
    const handleVideoPlay = useCallback(() => {
        animFrameRef.current = requestAnimationFrame(scanFrame);
    }, [scanFrame]);

    useEffect(() => {
        if (isOpen) {
            startCamera();
        } else {
            stopCamera();
            setFound(false);
            setCameraError("");
        }
        return () => stopCamera();
    }, [isOpen, startCamera, stopCamera]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <h2 className="text-lg font-bold font-open-sauce text-gray-900 flex items-center gap-2">
                        <QrCode className="w-5 h-5 text-bbc-primary" />
                        Scan Member Card
                    </h2>
                    <button
                        onClick={() => { stopCamera(); onClose(); }}
                        className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-500"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Camera view */}
                <div className="relative bg-black aspect-video flex items-center justify-center overflow-hidden">
                    <video
                        ref={videoRef}
                        className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`}
                        playsInline
                        muted
                        onPlay={handleVideoPlay}
                    />

                    {/* QR scan overlay */}
                    {cameraActive && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="relative w-48 h-48">
                                {/* Corner brackets */}
                                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-bbc-primary rounded-tl-md" />
                                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-bbc-primary rounded-tr-md" />
                                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-bbc-primary rounded-bl-md" />
                                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-bbc-primary rounded-br-md" />
                                {/* Scan line animation */}
                                <div className="absolute top-2 left-2 right-2 h-0.5 bg-bbc-primary/80 animate-scan-line" />
                            </div>
                        </div>
                    )}

                    {/* No camera / error state */}
                    {!cameraActive && !cameraError && (
                        <div className="flex flex-col items-center gap-3 text-white">
                            <Camera className="w-12 h-12 opacity-50 animate-pulse" />
                            <p className="text-sm opacity-70">{statusMsg}</p>
                        </div>
                    )}

                    {cameraError && (
                        <div className="flex flex-col items-center gap-3 text-white p-6 text-center">
                            <CameraOff className="w-12 h-12 text-red-400" />
                            <p className="text-sm text-red-300">{cameraError}</p>
                        </div>
                    )}
                </div>

                {/* Hidden canvas for frame processing */}
                <canvas ref={canvasRef} className="hidden" />

                {/* Status bar */}
                <div className="p-4 text-center">
                    {scanning && !found && (
                        <p className="text-sm text-gray-500 font-medium flex items-center justify-center gap-2">
                            <span className="inline-block w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                            {statusMsg}
                        </p>
                    )}
                    {found && (
                        <p className="text-sm text-bbc-primary font-semibold">{statusMsg}</p>
                    )}
                    {cameraError && (
                        <button
                            onClick={startCamera}
                            className="mt-2 px-4 py-2 bg-bbc-primary text-white rounded-lg text-sm font-bold"
                        >
                            Retry Camera
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
