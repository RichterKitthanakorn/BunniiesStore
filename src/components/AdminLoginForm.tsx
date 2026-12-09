"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldAlert } from "lucide-react";
import { BunniiesLogo } from "./BunniiesLogo";

export function AdminLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-gradient-to-b from-rose-50/70 via-[#fffaf8] to-white px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-rose-600 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้าหลัก Bunniies Store
        </Link>

        <div className="rounded-3xl border border-rose-100 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <BunniiesLogo className="h-14 w-14" />
            <h1 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-bold text-zinc-900">
              เข้าสู่ระบบเจ้าของร้าน
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Bunniies Store • ระบบจัดการเครดิต
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              สิทธิ์การแก้ไขและอัปโหลดรูปภาพสงวนไว้เฉพาะเจ้าของร้านเท่านั้น บุคคลทั่วไปไม่สามารถสมัครหรือแก้ไขข้อมูลได้
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="owner-username"
                className="block text-sm font-medium text-zinc-700 mb-1.5"
              >
                ชื่อผู้ใช้เจ้าของร้าน
              </label>
              <input
                id="owner-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอกชื่อผู้ใช้"
                className="w-full rounded-2xl border border-rose-200 bg-white px-4 py-3 text-base sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100"
              />
            </div>

            <div>
              <label
                htmlFor="owner-password"
                className="block text-sm font-medium text-zinc-700 mb-1.5"
              >
                รหัสผ่าน
              </label>
              <div className="relative">
                <input
                  id="owner-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่าน"
                  className="w-full rounded-2xl border border-rose-200 bg-white px-4 py-3 pr-12 text-base sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-zinc-400 hover:text-zinc-700"
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm shadow-rose-200 hover:bg-rose-700 active:scale-[0.99] disabled:opacity-60 transition"
            >
              <Lock className="h-4 w-4" />
              <span>{submitting ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบจัดการร้าน"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
