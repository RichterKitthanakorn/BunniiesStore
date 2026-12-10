"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRightLeft,
  BadgeCheck,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  CreditCard,
  ExternalLink,
  Landmark,
  Lock,
  MessageCircle,
  Sparkles,
  Wallet,
  X,
  ZoomIn,
} from "lucide-react";
import { BunniiesLogo } from "./BunniiesLogo";
import { StoreNavTabs } from "./StoreNavTabs";

const LINE_URL = "https://lin.ee/sU6BmMy";

type ServiceSectionId = "all" | "exchange" | "icloud" | "credit" | "payment";

interface ServicePoster {
  id: Exclude<ServiceSectionId, "all">;
  title: string;
  subtitle: string;
  imageUrl: string;
  badgeText: string;
  badgeClass: string;
}

const SERVICE_POSTERS: ServicePoster[] = [
  {
    id: "exchange",
    title: "บริการรับแลกเงิน",
    subtitle: "รับแลกวอลเล็ต ⇄ ธนาคาร • ShopeePay ⇄ ธนาคาร",
    imageUrl: "/services/exchange-rate.jpg",
    badgeText: "เริ่มต้น ฟรี / 1 บาท",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    id: "icloud",
    title: "รับจำนำ iCloud บ้านบันนี่",
    subtitle: "ไม่ต้องวางเครื่อง • ใช้ไอคราวตัวเองได้ • ราย 15 / 30 วัน",
    imageUrl: "/services/icloud-pawn.jpg",
    badgeText: "ไม่มีโอนก่อน",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
  {
    id: "credit",
    title: "บริการรับแลกสินเชื่อ",
    subtitle: "SPayLater • TikTok • Thisshop • Ulite • Laz • Pay Next",
    imageUrl: "/services/credit-exchange.jpg",
    badgeText: "ออกค่าดาวน์ให้ทุกเคส",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    id: "payment",
    title: "ช่องทางการโอนเงิน & โน้ตสลิป",
    subtitle: "บัญชีธนาคารกรุงเทพ • ทรูมันนี่วอเลต • QR พร้อมเพย์",
    imageUrl: "/services/payment-qr.jpg",
    badgeText: "เช็กชื่อก่อนโอนทุกครั้ง",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
];

function calculateExchangeFee(amount: number): { feeText: string; totalToPay?: number } | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (amount <= 20) return { feeText: "ฟรี (0 บาท)", totalToPay: amount };
  if (amount <= 1000) {
    const fee = Math.ceil(amount / 100);
    return { feeText: `${fee} บาท`, totalToPay: amount + fee };
  }
  const fee = Math.ceil((amount / 100) * 100) / 100;
  return {
    feeText: `ประมาณ ${new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 }).format(fee)} บาท (ร้อยละ 1.-)`,
    totalToPay: amount + fee,
  };
}

interface ServicesClientProps {
  productsCount: number;
  isOwnerAuthenticated: boolean;
}

export function ServicesClient({
  productsCount,
  isOwnerAuthenticated,
}: ServicesClientProps) {
  const [activeFilter, setActiveFilter] = useState<ServiceSectionId>("all");
  const [exchangeAmount, setExchangeAmount] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      if (e.key === "ArrowLeft" && lightboxIdx > 0) setLightboxIdx(lightboxIdx - 1);
      if (e.key === "ArrowRight" && lightboxIdx < SERVICE_POSTERS.length - 1) {
        setLightboxIdx(lightboxIdx + 1);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [lightboxIdx]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const feeEstimate = calculateExchangeFee(Number(exchangeAmount));
  const showCard = (id: Exclude<ServiceSectionId, "all">) =>
    activeFilter === "all" || activeFilter === id;

  return (
    <div className="min-h-screen flex flex-col bg-[#fffaf8]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-rose-100/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <BunniiesLogo className="h-11 w-11 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-bold tracking-tight text-zinc-900 truncate">
                  Bunniies Store
                </h1>
                <BadgeCheck className="h-4 w-4 text-rose-500 shrink-0" aria-label="ร้านค้ายืนยันตัวตน" />
              </div>
              <p className="text-[11px] sm:text-xs text-zinc-500 truncate">
                เรทราคา • เงื่อนไขบริการ • ช่องทางโอนเงินร้าน
              </p>
            </div>
          </Link>

          <Link
            href={isOwnerAuthenticated ? "/admin" : "/admin/login"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition active:scale-95 shrink-0 ${
              isOwnerAuthenticated
                ? "bg-rose-600 text-white shadow-sm shadow-rose-200 hover:bg-rose-700"
                : "border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100"
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{isOwnerAuthenticated ? "จัดการร้าน" : "เจ้าของร้าน"}</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        <StoreNavTabs active="services" productsCount={productsCount} />

        {/* Hero Card */}
        <section className="rounded-3xl border border-rose-100 bg-gradient-to-br from-purple-50/70 via-white to-rose-50/70 p-5 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-purple-700 border border-purple-100 shadow-2xs">
                <Sparkles className="h-4 w-4" />
                <span>บริการทั้งหมดของร้าน Bunniies Store</span>
              </div>
              <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-zinc-900 leading-snug">
                เรทบริการและช่องทางติดต่อร้าน
              </h2>
              <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                เช็กเรทรับแลกเงิน ตารางยอดจำนำ iCloud บริการแลกสินเชื่อ และเลขบัญชีร้านได้ในหน้าเดียว
                (แตะที่ภาพป้ายเพื่อซูมดูรายละเอียดได้ชัดเจน)
              </p>
            </div>

            <div className="flex flex-col gap-2 self-start sm:self-center shrink-0">
              <a
                href={LINE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-emerald-200 hover:bg-emerald-700 active:scale-[0.99] transition"
              >
                <MessageCircle className="h-4 w-4" />
                <span>ทักแชท LINE: @549ipfcn</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>
              <button
                type="button"
                onClick={() => handleCopy("line-hero", "@549ipfcn")}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-purple-200 bg-white px-4 py-2 text-xs font-medium text-purple-800 hover:bg-purple-50 transition"
              >
                {copiedKey === "line-hero" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>คัดลอกไอดี @549ipfcn แล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>คัดลอก LINE ID (@549ipfcn มี@)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Filter Tabs */}
        <section className="mt-5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: "all" as const, label: "ทั้งหมด (4)" },
            { id: "exchange" as const, label: "รับแลกเงิน" },
            { id: "icloud" as const, label: "จำนำ iCloud" },
            { id: "credit" as const, label: "แลกสินเชื่อ" },
            { id: "payment" as const, label: "ช่องทางโอนเงิน" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`shrink-0 rounded-full border px-4 py-2 text-xs sm:text-sm font-medium transition ${
                activeFilter === tab.id
                  ? "border-rose-600 bg-rose-600 text-white shadow-xs"
                  : "border-rose-200 bg-white text-zinc-700 hover:bg-rose-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </section>

        {/* Service Cards */}
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 1. Exchange Service */}
          {showCard("exchange") && (
            <article className="overflow-hidden rounded-3xl border border-purple-100 bg-white shadow-xs flex flex-col">
              <div
                onClick={() => setLightboxIdx(0)}
                className="group relative cursor-pointer overflow-hidden bg-purple-50/40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/services/exchange-rate.jpg"
                  alt="บริการรับแลกเงิน Bunniies Store"
                  className="w-full aspect-square object-cover transition duration-300 group-hover:scale-[1.02]"
                />
                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
                  <ZoomIn className="h-3.5 w-3.5" /> แตะเพื่อขยายรูป
                </span>
              </div>

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                        <ArrowRightLeft className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
                          บริการรับแลกเงิน
                        </h3>
                        <p className="text-xs text-zinc-500">
                          วอลเล็ต ⇄ ธนาคาร • ShopeePay ⇄ ธนาคาร
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      1–20 บาท ฟรี
                    </span>
                  </div>

                  {/* Quick Fee Calculator */}
                  <div className="rounded-2xl border border-purple-100 bg-purple-50/40 p-3.5 space-y-2">
                    <label
                      htmlFor="exchange-calc"
                      className="flex items-center gap-1.5 text-xs font-semibold text-purple-900"
                    >
                      <Calculator className="h-3.5 w-3.5 text-purple-600" />
                      <span>คำนวณค่าบริการแลกเงินเบื้องต้น</span>
                    </label>
                    <input
                      id="exchange-calc"
                      type="number"
                      min="1"
                      inputMode="numeric"
                      value={exchangeAmount}
                      onChange={(e) => setExchangeAmount(e.target.value)}
                      placeholder="ใส่จำนวนเงินที่ต้องการแลก (บาท) เช่น 500"
                      className="w-full rounded-xl border border-purple-200 bg-white px-3.5 py-2 text-base sm:text-sm text-zinc-900 focus:border-purple-400 focus:outline-none"
                    />
                    {feeEstimate && (
                      <p className="text-xs text-purple-900">
                        ค่าบริการ: <strong className="text-rose-600">{feeEstimate.feeText}</strong>
                        {feeEstimate.totalToPay !== undefined && (
                          <span className="text-zinc-600">
                            {" "}
                            (รวมยอดประมาณ{" "}
                            {new Intl.NumberFormat("th-TH", {
                              maximumFractionDigits: 2,
                            }).format(feeEstimate.totalToPay)}{" "}
                            บาท)
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-800">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                      <span>
                        กรณีชื่อไม่ตรง ใส่โน้ต: <strong>แลกกับบันบัน</strong> เท่านั้น
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy("note-exchange", "แลกกับบันบัน")}
                      className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 border border-red-200 hover:bg-red-100"
                    >
                      {copiedKey === "note-exchange" ? "คัดลอกแล้ว" : "คัดลอกโน้ต"}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={LINE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-rose-700 transition"
                  >
                    <MessageCircle className="h-4 w-4" /> ทักแลกเงินทาง LINE
                  </a>
                  <Link
                    href="/"
                    className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-rose-700 hover:bg-rose-50 transition"
                  >
                    ดูเครดิตร้าน
                  </Link>
                </div>
              </div>
            </article>
          )}

          {/* 2. Payment Channels & Slip Note */}
          {showCard("payment") && (
            <article className="overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-xs flex flex-col">
              <div
                onClick={() => setLightboxIdx(3)}
                className="group relative cursor-pointer overflow-hidden bg-sky-50/40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/services/payment-qr.jpg"
                  alt="ช่องทางการโอนเงินและโน้ตสลิป Apisara Prom"
                  className="w-full aspect-square object-cover transition duration-300 group-hover:scale-[1.02]"
                />
                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
                  <ZoomIn className="h-3.5 w-3.5" /> แตะเพื่อขยาย QR
                </span>
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700">
                        <Landmark className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
                          ช่องทางการโอนเงิน
                        </h3>
                        <p className="text-xs text-zinc-500">
                          ชื่อบัญชี: <strong className="text-zinc-800">Apisara Prom</strong> (เช็กชื่อก่อนโอนทุกครั้ง)
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* BBL Account Copy */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-blue-100 bg-blue-50/50 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-blue-800">
                        ธนาคารกรุงเทพ (BBL)
                      </p>
                      <p className="font-[family-name:var(--font-display)] text-base font-bold text-zinc-900 tracking-wide">
                        673-7-12407-0
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy("bbl", "6737124070")}
                      className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-100"
                    >
                      {copiedKey === "bbl" ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" /> คัดลอกแล้ว
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> คัดลอกเลขบัญชี
                        </>
                      )}
                    </button>
                  </div>

                  {/* TrueMoney Wallet Copy */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-orange-100 bg-orange-50/60 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-orange-800 flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5" /> ทรูมันนี่วอเลต
                      </p>
                      <p className="font-[family-name:var(--font-display)] text-base font-bold text-zinc-900 tracking-wide">
                        084-974-1649
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy("tmn", "0849741649")}
                      className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-orange-700 border border-orange-200 hover:bg-orange-100"
                    >
                      {copiedKey === "tmn" ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" /> คัดลอกแล้ว
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> คัดลอกเบอร์
                        </>
                      )}
                    </button>
                  </div>

                  {/* Slip Note Copy */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-purple-100 bg-purple-50/60 px-3.5 py-2.5 text-xs text-purple-900">
                    <span>
                      รบกวนโน้ตสลิปทุกครั้ง: <strong>ซื้อขายกับบันบัน</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy("note-buy", "ซื้อขายกับบันบัน")}
                      className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-purple-700 border border-purple-200 hover:bg-purple-100"
                    >
                      {copiedKey === "note-buy" ? "คัดลอกแล้ว" : "คัดลอกโน้ต"}
                    </button>
                  </div>
                </div>

                <p className="text-[11px] text-zinc-500 pt-1">
                  * โอนแล้วรบกวนแจ้งสลิปให้แอดมินทุกครั้งเพื่อความรวดเร็วในการตรวจสอบครับ
                </p>
              </div>
            </article>
          )}

          {/* 3. iCloud Pawn */}
          {showCard("icloud") && (
            <article className="overflow-hidden rounded-3xl border border-violet-100 bg-white shadow-xs flex flex-col">
              <div
                onClick={() => setLightboxIdx(1)}
                className="group relative cursor-pointer overflow-hidden bg-violet-50/40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/services/icloud-pawn.jpg"
                  alt="รับจำนำ iCloud บ้านบันนี่"
                  className="w-full aspect-[4/3] sm:aspect-square object-cover transition duration-300 group-hover:scale-[1.02]"
                />
                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
                  <ZoomIn className="h-3.5 w-3.5" /> แตะเพื่อดูตารางรุ่นและดอก
                </span>
              </div>

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-violet-700">
                        <Cloud className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
                          รับจำนำ iCloud บ้านบันนี่
                        </h3>
                        <p className="text-xs text-zinc-500">
                          รองรับ iPhone XR จนถึง 17 Pro / Pro Max
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                      ไม่มีโอนก่อน
                    </span>
                  </div>

                  <ul className="grid grid-cols-1 gap-1.5 text-xs text-zinc-700 sm:grid-cols-2 bg-violet-50/40 rounded-2xl p-3.5 border border-violet-100">
                    <li>• อายุ 18 ปีขึ้นไป / เครื่องศูนย์ไทย</li>
                    <li>• แบต 75% ขึ้นไป / ไม่ผ่านการซ่อม</li>
                    <li>• ไม่ต้องวางเครื่อง ใช้ไอคราวตัวเองได้</li>
                    <li>• ราย 15 วัน / 30 วัน (หักเอกสาร 10%)</li>
                  </ul>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={LINE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-violet-700 transition"
                  >
                    <MessageCircle className="h-4 w-4" /> ทักสอบถามจำนำ iCloud
                  </a>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(1)}
                    className="inline-flex items-center justify-center rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-violet-700 hover:bg-violet-50"
                  >
                    ซูมดูตารางยอด
                  </button>
                </div>
              </div>
            </article>
          )}

          {/* 4. Credit / PayLater Exchange */}
          {showCard("credit") && (
            <article className="overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-xs flex flex-col">
              <div
                onClick={() => setLightboxIdx(2)}
                className="group relative cursor-pointer overflow-hidden bg-amber-50/40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/services/credit-exchange.jpg"
                  alt="บริการรับแลกเงินสินเชื่อ Thisshop Ulite SPayLater PayNext"
                  className="w-full aspect-square object-cover transition duration-300 group-hover:scale-[1.02]"
                />
                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
                  <ZoomIn className="h-3.5 w-3.5" /> แตะเพื่อขยายรูป
                </span>
              </div>

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800">
                        <CreditCard className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
                          บริการรับแลกสินเชื่อ
                        </h3>
                        <p className="text-xs text-zinc-500">
                          SPayLater • TikTok • Thisshop • Ulite • Laz • Pay Next
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                      ออกค่าดาวน์ให้ทุกเคส
                    </span>
                  </div>

                  <ul className="space-y-1.5 text-xs text-zinc-700 bg-amber-50/40 rounded-2xl p-3.5 border border-amber-100">
                    <li>• Thisshop / Ulite ออกค่าดาวน์ให้ทุกเคส</li>
                    <li>• เปิดรับตลอด พร้อมสอนวิธีกดสินค้าให้ทุกขั้นตอน</li>
                    <li>• เอกสารน้อย ไม่ยุ่งยาก โอนไว ขึ้นเลขแทรคโอนทันที</li>
                  </ul>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={LINE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-amber-700 transition"
                  >
                    <MessageCircle className="h-4 w-4" /> ทักแลกสินเชื่อทาง LINE
                  </a>
                  <Link
                    href="/"
                    className="inline-flex items-center justify-center rounded-xl border border-amber-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-amber-800 hover:bg-amber-50"
                  >
                    ดูเครดิตจริง
                  </Link>
                </div>
              </div>
            </article>
          )}
        </div>

        {/* Contact Footer Card */}
        <section className="mt-7 rounded-3xl border border-rose-100 bg-white p-5 sm:p-6 shadow-2xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-base sm:text-lg font-bold text-zinc-900">
                ช่องทางติดต่อร้านอย่างเป็นทางการ
              </h3>
              <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                Facebook: <strong className="text-zinc-800">Praewa Apisara</strong> • LINE:{" "}
                <strong className="text-emerald-700">@549ipfcn (มี@)</strong>
              </p>
            </div>
            <a
              href={LINE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 transition"
            >
              <MessageCircle className="h-4 w-4" />
              <span>ติดต่อสอบถามทันที</span>
            </a>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-rose-100 bg-white/80 py-6 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-6xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="font-medium text-zinc-700">
            © {new Date().getFullYear()} Bunniies Store • บริการรับแลกเงิน จำนำไอคราว และแลกสินเชื่อ
          </p>
          <p>ระวังบุคคลแอบอ้าง โปรดตรวจสอบชื่อบัญชีก่อนโอนทุกครั้ง</p>
        </div>
      </footer>

      {/* Poster Zoom Lightbox */}
      {lightboxIdx !== null && SERVICE_POSTERS[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIdx(null)}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div className="text-xs sm:text-sm">
              <span className="font-semibold">{SERVICE_POSTERS[lightboxIdx].title}</span>
              <span className="ml-2 text-white/60">
                ({lightboxIdx + 1} / {SERVICE_POSTERS.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              aria-label="ปิดรูป"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center p-3 sm:p-6 overflow-hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxIdx(null);
            }}
          >
            {lightboxIdx > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx(lightboxIdx - 1);
                }}
                className="absolute left-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
                aria-label="ป้ายก่อนหน้า"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={SERVICE_POSTERS[lightboxIdx].imageUrl}
              alt={SERVICE_POSTERS[lightboxIdx].title}
              className="max-h-full max-w-full rounded-xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />

            {lightboxIdx < SERVICE_POSTERS.length - 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx(lightboxIdx + 1);
                }}
                className="absolute right-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
                aria-label="ป้ายถัดไป"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
