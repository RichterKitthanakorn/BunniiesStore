"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightLeft,
  BadgeCheck,
  Cloud,
  Columns2,
  CreditCard,
  ImageIcon,
  Lock,
  Pin,
  Search,
  ShieldCheck,
  ShoppingBag,
  Square,
  X,
} from "lucide-react";
import {
  CATEGORY_MAP,
  CREDIT_CATEGORIES,
  type CreditCategoryId,
} from "@/lib/categories";
import { formatThaiDate } from "@/lib/format";
import type { CreditItem, CreditStatsResponse } from "@/types/credit";
import { BunniiesLogo } from "./BunniiesLogo";
import { CreditLightbox } from "./CreditLightbox";

interface StorefrontClientProps {
  initialItems: CreditItem[];
  initialTotalFiltered: number;
  initialStats: CreditStatsResponse;
  initialVersion: string;
  isOwnerAuthenticated: boolean;
}

const CATEGORY_ICON: Record<CreditCategoryId, React.ReactNode> = {
  "bank-to-truemoney": <ArrowRightLeft className="h-4 w-4" />,
  "icloud-pawn": <Cloud className="h-4 w-4" />,
  "credit-exchange": <CreditCard className="h-4 w-4" />,
  "product-sales": <ShoppingBag className="h-4 w-4" />,
};

export function StorefrontClient({
  initialItems,
  initialTotalFiltered,
  initialStats,
  initialVersion,
  isOwnerAuthenticated,
}: StorefrontClientProps) {
  const [items, setItems] = useState<CreditItem[]>(initialItems);
  const [totalFiltered, setTotalFiltered] = useState<number>(initialTotalFiltered);
  const [stats, setStats] = useState<CreditStatsResponse>(initialStats);
  const [activeCategory, setActiveCategory] = useState<CreditCategoryId | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [mobileColumns, setMobileColumns] = useState<2 | 1>(2);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [liveToast, setLiveToast] = useState(false);

  const lastKnownVersionRef = useRef<string>(initialVersion);
  const lastCheckAtRef = useRef<number>(Date.now());
  const lastActivityAtRef = useRef<number>(Date.now());
  const pendingSyncRef = useRef<boolean>(false);
  const checkingRef = useRef<boolean>(false);
  const lightboxOpenRef = useRef<boolean>(false);
  const activeQueryRef = useRef<{
    category: CreditCategoryId | "all";
    search: string;
    loadedCount: number;
  }>({
    category: "all",
    search: "",
    loadedCount: initialItems.length,
  });

  useEffect(() => {
    lightboxOpenRef.current = lightboxIndex !== null;
  }, [lightboxIndex]);

  useEffect(() => {
    activeQueryRef.current = {
      category: activeCategory,
      search: debouncedSearch,
      loadedCount: Math.max(30, items.length),
    };
  }, [activeCategory, debouncedSearch, items.length]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchCredits = useCallback(
    async (
      category: CreditCategoryId | "all",
      search: string,
      offset = 0,
      append = false,
      options?: { silent?: boolean; limit?: number }
    ) => {
      const silent = options?.silent ?? false;
      if (!silent) {
        if (append) {
          setLoadingMore(true);
        } else {
          setLoading(true);
        }
      }

      try {
        const params = new URLSearchParams({
          category,
          search,
          limit: String(options?.limit ?? 30),
          offset: String(offset),
        });
        const res = await fetch(`/api/credits?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: CreditItem[];
          totalFiltered: number;
          stats: CreditStatsResponse;
          version?: string;
        };

        setItems((prev) => (append ? [...prev, ...data.items] : data.items));
        setTotalFiltered(data.totalFiltered);
        setStats(data.stats);
        if (data.version) {
          lastKnownVersionRef.current = data.version;
        }
      } finally {
        if (!silent) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    []
  );

  const checkForUpdates = useCallback(
    async (forceFetch = false) => {
      if (checkingRef.current) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }

      checkingRef.current = true;
      lastCheckAtRef.current = Date.now();

      try {
        let shouldRefresh = forceFetch;
        if (!shouldRefresh) {
          const res = await fetch("/api/credits/version", { cache: "no-store" });
          if (!res.ok) return;
          const data = (await res.json()) as { version?: string };
          if (data.version && data.version !== lastKnownVersionRef.current) {
            lastKnownVersionRef.current = data.version;
            shouldRefresh = true;
          }
        }

        if (!shouldRefresh) return;

        if (lightboxOpenRef.current) {
          pendingSyncRef.current = true;
          return;
        }

        const q = activeQueryRef.current;
        await fetchCredits(q.category, q.search, 0, false, {
          silent: true,
          limit: Math.min(q.loadedCount, 200),
        });
        setLiveToast(true);
      } catch {
        // Ignore transient network errors during background sync
      } finally {
        checkingRef.current = false;
      }
    },
    [fetchCredits]
  );

  useEffect(() => {
    if (!liveToast) return;
    const t = setTimeout(() => setLiveToast(false), 3500);
    return () => clearTimeout(t);
  }, [liveToast]);

  // Apply queued update right after closing lightbox
  useEffect(() => {
    if (lightboxIndex === null && pendingSyncRef.current) {
      pendingSyncRef.current = false;
      void checkForUpdates(true);
    }
  }, [lightboxIndex, checkForUpdates]);

  // Lightweight adaptive real-time sync: pauses in background, slows down when idle
  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const markActive = () => {
      const wasLongIdle = Date.now() - lastActivityAtRef.current > 15 * 60 * 1000;
      lastActivityAtRef.current = Date.now();
      if (wasLongIdle) {
        scheduleNext(1000);
      }
    };

    const scheduleNext = (overrideMs?: number) => {
      if (disposed) return;
      if (timerId) clearTimeout(timerId);
      if (document.visibilityState !== "visible") return;

      const idleMs = Date.now() - lastActivityAtRef.current;
      if (idleMs > 15 * 60 * 1000) {
        return; // Pause after 15m of complete inactivity until user interacts/returns
      }

      const nextDelay = overrideMs ?? (idleMs > 3 * 60 * 1000 ? 25000 : 12000);
      timerId = setTimeout(async () => {
        await checkForUpdates(false);
        scheduleNext();
      }, nextDelay);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        lastActivityAtRef.current = Date.now();
        if (Date.now() - lastCheckAtRef.current >= 4000) {
          void checkForUpdates(false);
        }
        scheduleNext();
      } else if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      bc = new BroadcastChannel("bunniies-credits-sync");
      bc.onmessage = () => {
        void checkForUpdates(true);
      };
    }

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("pointerdown", markActive, { passive: true });
    window.addEventListener("keydown", markActive, { passive: true });
    window.addEventListener("scroll", markActive, { passive: true });

    scheduleNext();

    return () => {
      disposed = true;
      if (timerId) clearTimeout(timerId);
      if (bc) bc.close();
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("pointerdown", markActive);
      window.removeEventListener("keydown", markActive);
      window.removeEventListener("scroll", markActive);
    };
  }, [checkForUpdates]);

  useEffect(() => {
    if (!hasInteracted) return;
    void fetchCredits(activeCategory, debouncedSearch, 0, false);
  }, [activeCategory, debouncedSearch, hasInteracted, fetchCredits]);

  const handleCategoryChange = (cat: CreditCategoryId | "all") => {
    setHasInteracted(true);
    setActiveCategory(cat);
  };

  const handleSearchChange = (value: string) => {
    setHasInteracted(true);
    setSearchInput(value);
  };

  const hasMore = items.length < totalFiltered;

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
                คลังเครดิตแลกเงิน • จำนำไอคราว • แลกสินเชื่อ • ขายสินค้า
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
        {/* Hero / Trust Summary Card */}
        <section className="relative overflow-hidden rounded-3xl border border-rose-100 bg-gradient-to-br from-rose-50 via-white to-pink-50/60 p-5 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-rose-600 border border-rose-100 shadow-2xs">
                  <ShieldCheck className="h-4 w-4" />
                  <span>อัปเดตหลักฐานโดยเจ้าของร้านโดยตรง 100%</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 border border-emerald-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  อัปเดตอัตโนมัติ
                </span>
              </div>
              <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-zinc-900 leading-snug">
                เครดิตรวมบริการร้าน Bunniies Store
              </h2>
              <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                รวมรูปสลิปและรีวิวการให้บริการจริง แยกหมวดหมู่ชัดเจน ตรวจสอบได้ทุกขั้นตอน
                เฉพาะเจ้าของร้านเท่านั้นที่เพิ่มหรือแก้ไขข้อมูลได้
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-center rounded-2xl bg-white px-5 py-3.5 border border-rose-100 shadow-xs">
              <div className="text-right sm:text-center">
                <p className="text-xs font-medium text-zinc-500">เครดิตทั้งหมดในระบบ</p>
                <p className="font-[family-name:var(--font-display)] text-3xl font-bold text-rose-600">
                  {stats.total.toLocaleString("th-TH")}
                </p>
              </div>
              <div className="h-10 w-px bg-rose-100" />
              <div className="text-xs text-zinc-600 leading-tight">
                รายการ
                <br />
                ยืนยันแล้ว
              </div>
            </div>
          </div>

          {/* 4 Service Category Summary Pills */}
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {CREDIT_CATEGORIES.map((cat) => {
              const count = stats.byCategory[cat.id] ?? 0;
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(isSelected ? "all" : cat.id)}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${
                    isSelected
                      ? "border-rose-400 bg-white ring-2 ring-rose-200 shadow-sm"
                      : "border-rose-100/90 bg-white/85 hover:bg-white hover:border-rose-200"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${cat.badgeBg}`}
                    >
                      {CATEGORY_ICON[cat.id]}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 truncate">{cat.shortLabel}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{cat.label}</p>
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold text-zinc-700">
                    {count.toLocaleString("th-TH")}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Filter & Search Bar (Sticky on Mobile) */}
        <section className="sticky top-[65px] z-20 -mx-4 mt-5 bg-[#fffaf8]/95 px-4 py-3 backdrop-blur-md border-b border-rose-100/60 sm:static sm:mx-0 sm:mt-7 sm:bg-transparent sm:px-0 sm:py-0 sm:border-none">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Horizontal Scrollable Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => handleCategoryChange("all")}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs sm:text-sm font-medium transition ${
                  activeCategory === "all"
                    ? "border-rose-600 bg-rose-600 text-white shadow-xs"
                    : "border-rose-200 bg-white text-zinc-700 hover:bg-rose-50"
                }`}
              >
                ทั้งหมด ({stats.total})
              </button>

              {CREDIT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs sm:text-sm font-medium transition ${
                    activeCategory === cat.id
                      ? cat.activeBg + " shadow-xs"
                      : "border-rose-200 bg-white text-zinc-700 hover:bg-rose-50"
                  }`}
                >
                  {CATEGORY_ICON[cat.id]}
                  <span>{cat.shortLabel}</span>
                </button>
              ))}
            </div>

            {/* Search + Mobile Column Toggle */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="ค้นหาชื่อ ยอด หรือหมายเหตุ..."
                  className="w-full rounded-full border border-rose-200 bg-white py-2 pl-9 pr-8 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:text-zinc-700"
                    aria-label="ล้างคำค้นหา"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Mobile View Density Switcher */}
              <div className="flex sm:hidden items-center rounded-full border border-rose-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setMobileColumns(2)}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                    mobileColumns === 2 ? "bg-rose-600 text-white" : "text-zinc-500"
                  }`}
                  aria-label="แสดงแบบ 2 คอลัมน์"
                >
                  <Columns2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileColumns(1)}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                    mobileColumns === 1 ? "bg-rose-600 text-white" : "text-zinc-500"
                  }`}
                  aria-label="แสดงแบบ 1 คอลัมน์"
                >
                  <Square className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Active Category Description */}
        {activeCategory !== "all" && (
          <div className="mt-4 rounded-2xl border border-rose-100 bg-white px-4 py-3 text-xs sm:text-sm text-zinc-600 flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${CATEGORY_MAP[activeCategory].dotColor}`} />
            <span>{CATEGORY_MAP[activeCategory].description}</span>
          </div>
        )}

        {/* Gallery Grid */}
        <section className="mt-5">
          {loading ? (
            <div
              className={`grid gap-3 sm:gap-5 ${
                mobileColumns === 2 ? "grid-cols-2" : "grid-cols-1"
              } sm:grid-cols-3 lg:grid-cols-4`}
            >
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-2xl border border-rose-100 bg-white p-2 animate-pulse"
                >
                  <div className="aspect-[3/4] w-full rounded-xl bg-rose-100/60" />
                  <div className="mt-2.5 h-3.5 w-2/3 rounded bg-rose-100/70" />
                  <div className="mt-1.5 h-3 w-1/2 rounded bg-rose-50" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-rose-200 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                <ImageIcon className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-[family-name:var(--font-display)] text-lg font-semibold text-zinc-900">
                {debouncedSearch
                  ? "ไม่พบเครดิตที่ตรงกับคำค้นหา"
                  : "ยังไม่มีรูปภาพเครดิตในหมวดนี้"}
              </h3>
              <p className="mt-1.5 text-sm text-zinc-500 max-w-md mx-auto">
                {debouncedSearch
                  ? "ลองเปลี่ยนคำค้นหาหรือกดเลือกหมวดหมู่ทั้งหมด"
                  : "เจ้าของร้านสามารถเข้าสู่ระบบเพื่ออัปโหลดรูปสลิปและหลักฐานเครดิตได้ทันที"}
              </p>
              {isOwnerAuthenticated && (
                <Link
                  href="/admin"
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-rose-700 transition"
                >
                  ไปหน้าอัปโหลดรูปเครดิต
                </Link>
              )}
            </div>
          ) : (
            <>
              <div
                className={`grid gap-3 sm:gap-5 ${
                  mobileColumns === 2 ? "grid-cols-2" : "grid-cols-1"
                } sm:grid-cols-3 lg:grid-cols-4`}
              >
                {items.map((item, idx) => {
                  const category = CATEGORY_MAP[item.category];
                  return (
                    <article
                      key={item.id}
                      onClick={() => setLightboxIndex(idx)}
                      className="group cursor-pointer overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md active:scale-[0.99]"
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image_url}
                          alt={item.title || category.label}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />

                        {item.is_pinned && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-rose-600/90 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs backdrop-blur-xs">
                            <Pin className="h-2.5 w-2.5" />
                            แนะนำ
                          </span>
                        )}

                        {item.amount_text && (
                          <span className="absolute right-2 bottom-2 rounded-full bg-zinc-900/80 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                            {item.amount_text}
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 sm:p-3.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] sm:text-[11px] font-medium truncate ${category.badgeBg}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${category.dotColor}`} />
                            <span className="truncate">{category.shortLabel}</span>
                          </span>
                          <span className="shrink-0 text-[10px] sm:text-[11px] text-zinc-400">
                            {formatThaiDate(item.created_at)}
                          </span>
                        </div>

                        {(item.title || item.note) && (
                          <div className="mt-2">
                            {item.title && (
                              <h3 className="text-xs sm:text-sm font-semibold text-zinc-900 line-clamp-1">
                                {item.title}
                              </h3>
                            )}
                            {item.note && (
                              <p className="mt-0.5 text-[11px] sm:text-xs text-zinc-500 line-clamp-2">
                                {item.note}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {hasMore && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() =>
                      fetchCredits(activeCategory, debouncedSearch, items.length, true)
                    }
                    className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white px-6 py-2.5 text-sm font-semibold text-rose-700 shadow-xs hover:bg-rose-50 disabled:opacity-50 transition"
                  >
                    {loadingMore
                      ? "กำลังโหลดเพิ่มเติม..."
                      : `โหลดเพิ่ม (เหลืออีก ${totalFiltered - items.length} รายการ)`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-rose-100 bg-white/80 py-6 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-6xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="font-medium text-zinc-700">
            © {new Date().getFullYear()} Bunniies Store • รวมเครดิตร้านค้าออนไลน์
          </p>
          <p>
            ข้อมูลทั้งหมดคือสลิปการโอนเงินจริงจากลูกค้า
          </p>
        </div>
      </footer>

      <CreditLightbox
        items={items}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={(idx) => setLightboxIndex(idx)}
      />

      {liveToast && (
        <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-full bg-zinc-900/90 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-xs">
          อัปเดตรายการเครดิตล่าสุดแล้ว
        </div>
      )}
    </div>
  );
}
