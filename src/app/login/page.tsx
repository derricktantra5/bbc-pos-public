"use client";

import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Eye, EyeOff, Delete } from "lucide-react";

type Tab = "owner" | "barista";

export default function LoginPage() {
    return (
        <Suspense>
            <LoginForm />
        </Suspense>
    );
}

function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get("callbackUrl") || "/";

    const [tab, setTab] = useState<Tab>("barista");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [pin, setPin] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleOwnerLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        const res = await signIn("credentials", {
            username,
            password,
            redirect: false,
        });
        setLoading(false);
        if (res?.ok) {
            router.push(callbackUrl === "/login" ? "/" : callbackUrl);
        } else {
            setError("Username atau password salah.");
        }
    };

    const handlePinLogin = async () => {
        if (pin.length < 4) return;
        setLoading(true);
        setError("");
        const res = await signIn("credentials", {
            username,
            password: pin,
            redirect: false,
        });
        setLoading(false);
        if (res?.ok) {
            router.push("/pos");
        } else {
            setError("Username atau PIN salah.");
            setPin("");
        }
    };

    const handlePinKey = (key: string) => {
        if (key === "DEL") {
            setPin(p => p.slice(0, -1));
        } else if (pin.length < 6) {
            const next = pin + key;
            setPin(next);
            if (next.length >= 4 && username) {
                // auto-submit when PIN reaches 4 digits and username is set
                setTimeout(async () => {
                    setLoading(true);
                    setError("");
                    const res = await signIn("credentials", {
                        username,
                        password: next,
                        redirect: false,
                    });
                    setLoading(false);
                    if (res?.ok) {
                        router.push("/pos");
                    } else {
                        setError("Username atau PIN salah.");
                        setPin("");
                    }
                }, 100);
            }
        }
    };

    return (
        <div
            className="min-h-screen flex items-center justify-center p-4"
            style={{
                backgroundImage: "url('/assets/images/textured_bg_dark.png')",
                backgroundSize: "cover",
                backgroundPosition: "center",
            }}
        >
            <div className="absolute inset-0 bg-black/60" />

            <div className="relative z-10 w-full max-w-sm flex flex-col items-center">
                {/* Logo */}
                <div className="flex flex-col items-center mb-8">
                    <Image
                        src="/assets/images/mascot_traced.png"
                        alt="BBC Mascot"
                        width={72}
                        height={72}
                        className="mb-3 drop-shadow-xl"
                    />
                    <Image
                        src="/assets/images/bbc_logo_white.png"
                        alt="Big Brew Coffee"
                        width={150}
                        height={45}
                        className="object-contain drop-shadow-lg"
                    />
                    <p className="text-white/40 text-xs tracking-[0.25em] uppercase mt-2 font-medium">
                        cool people deserve coffee
                    </p>
                </div>

                {/* Card */}
                <div className="w-full bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl overflow-hidden">
                    {/* Tabs */}
                    <div className="flex border-b border-white/10">
                        <button
                            onClick={() => { setTab("barista"); setError(""); setPin(""); }}
                            className={`flex-1 py-3 text-sm font-bold transition-colors ${
                                tab === "barista"
                                    ? "bg-white/15 text-white border-b-2 border-[#FFD700]"
                                    : "text-white/40 hover:text-white/70"
                            }`}
                        >
                            Barista
                        </button>
                        <button
                            onClick={() => { setTab("owner"); setError(""); setPin(""); }}
                            className={`flex-1 py-3 text-sm font-bold transition-colors ${
                                tab === "owner"
                                    ? "bg-white/15 text-white border-b-2 border-[#FFD700]"
                                    : "text-white/40 hover:text-white/70"
                            }`}
                        >
                            Owner
                        </button>
                    </div>

                    <div className="p-6">
                        {error && (
                            <div className="mb-4 p-3 bg-red-500/20 border border-red-400/30 rounded-xl text-red-300 text-sm font-semibold text-center">
                                {error}
                            </div>
                        )}

                        {/* BARISTA — username + PIN pad */}
                        {tab === "barista" && (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-2">
                                        Username
                                    </label>
                                    <input
                                        type="text"
                                        value={username}
                                        onChange={e => setUsername(e.target.value)}
                                        placeholder="username kamu"
                                        className="w-full bg-white/10 border border-white/20 text-white rounded-xl px-4 py-3 text-sm font-semibold placeholder:text-white/30 focus:outline-none focus:border-[#FFD700]/60 focus:ring-1 focus:ring-[#FFD700]/30 transition-all"
                                        style={{ colorScheme: "dark" }}
                                    />
                                </div>

                                {/* PIN Display */}
                                <div>
                                    <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-2">
                                        PIN
                                    </label>
                                    <div className="flex justify-center gap-3 py-3">
                                        {[0, 1, 2, 3, 4, 5].map(i => (
                                            <div
                                                key={i}
                                                className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                                                    i < pin.length
                                                        ? "bg-[#FFD700] border-[#FFD700]"
                                                        : "bg-white/5 border-white/20"
                                                }`}
                                            >
                                                {i < pin.length && <div className="w-3 h-3 bg-[#142751] rounded-full" />}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* PIN Pad */}
                                <div className="grid grid-cols-3 gap-2">
                                    {["1","2","3","4","5","6","7","8","9","","0","DEL"].map((key, i) => (
                                        key === "" ? (
                                            <div key={i} />
                                        ) : (
                                            <button
                                                key={key}
                                                onClick={() => handlePinKey(key)}
                                                disabled={loading}
                                                className={`py-4 rounded-xl font-bold text-lg transition-all active:scale-95 disabled:opacity-50 ${
                                                    key === "DEL"
                                                        ? "bg-white/5 text-white/60 hover:bg-white/10 text-sm"
                                                        : "bg-white/10 text-white hover:bg-white/20 border border-white/10"
                                                }`}
                                            >
                                                {key === "DEL" ? <Delete className="w-5 h-5 mx-auto" /> : key}
                                            </button>
                                        )
                                    ))}
                                </div>

                                <button
                                    onClick={handlePinLogin}
                                    disabled={loading || pin.length < 4 || !username}
                                    className="w-full py-3.5 bg-[#142751] text-white rounded-xl font-bold text-sm hover:bg-[#142751]/80 active:scale-[0.98] transition-all disabled:opacity-50 mt-2"
                                >
                                    {loading ? "Masuk..." : "Masuk ke POS"}
                                </button>
                            </div>
                        )}

                        {/* OWNER — username + password */}
                        {tab === "owner" && (
                            <form onSubmit={handleOwnerLogin} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-2">
                                        Username
                                    </label>
                                    <input
                                        type="text"
                                        value={username}
                                        onChange={e => setUsername(e.target.value)}
                                        required
                                        placeholder="owner"
                                        className="w-full bg-white/10 border border-white/20 text-white rounded-xl px-4 py-3 text-sm font-semibold placeholder:text-white/30 focus:outline-none focus:border-[#FFD700]/60 transition-all"
                                        style={{ colorScheme: "dark" }}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-2">
                                        Password
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            value={password}
                                            onChange={e => setPassword(e.target.value)}
                                            required
                                            placeholder="••••••••"
                                            className="w-full bg-white/10 border border-white/20 text-white rounded-xl px-4 py-3 pr-11 text-sm font-semibold placeholder:text-white/30 focus:outline-none focus:border-[#FFD700]/60 transition-all"
                                            style={{ colorScheme: "dark" }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(s => !s)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70"
                                        >
                                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full py-3.5 bg-[#142751] text-white rounded-xl font-bold text-sm hover:bg-[#142751]/80 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {loading ? "Masuk..." : "Masuk ke Dashboard"}
                                </button>
                            </form>
                        )}
                    </div>
                </div>

                <p className="text-white/20 text-xs mt-6 text-center">
                    BBC POS v2 · {new Date().getFullYear()}
                </p>
            </div>
        </div>
    );
}
