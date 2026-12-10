"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Images,
  Lock,
  Pin,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { formatPriceThb } from "@/lib/format";
import type {
  ProductItem,
  ProductStatsResponse,
  ProductStatus,
} from "@/types/product";
import { BunniiesLogo } from "./BunniiesLogo";
import { ProductDetailModal } from "./ProductDetailModal";
import { StoreNavTabs } from "./StoreNavTabs";

interface ShopClientProps {
  initialItems: ProductItem[];
  initialTotalFiltered: number;
  initialStats: ProductStatsResponse;
  initialVersion: string;
  initialProductId?: string | null;
  isOwnerAuthenticated: boolean;
}

export function ShopClient({
  initialItems,
  initialTotalFiltered,
  initialStats,
  initialVersion,
  initialProductId,
  isOwnerAuthenticated,
}: ShopClientProps) {
  const [items, setItems] = useState<ProductItem[]>(initialItems);
  const [totalFiltered, setTotalFiltered] = useState<number>(initialTotalFiltered);
  const [stats, setStats] = useState<ProductStatsResponse>(initialStats);
  const [statusFilter, setStatusFilter] = useState<ProductStatus | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(() => {
    if (!initialProductId) return null;
    return initialItems.find((p) => p.id === initialProductId) ?? null;
  });
  const [liveToast, setLiveToast] = useState(false);

  const lastKnownVersionRef = useRef<string>(initialVersion);
  const lastCheckAtRef = useRef<number>(Date.now());
  const lastActivityAtRef = useRef<number>(Date.now());
  const checkingRef = useRef<boolean>(false);
  const modalOpenRef = useRef<boolean>(Boolean(selectedProduct));
  const pendingSyncRef = useRef<boolean>(false);
  const activeQueryRef = useRef<{
    status: ProductStatus | "all";
    search: string;
    loadedCount: number;
  }>({
    status: "all",
    search: "",
    loadedCount: initialItems.length,
  });

  useEffect(() => {
    modalOpenRef.current = selectedProduct !== null;
  }, [selectedProduct]);

  useEffect(() => {
    activeQueryRef.current = {
      status: statusFilter,
      search: debouncedSearch,
      loadedCount: Math.max(30, items.length),
    };
  }, [statusFilter, debouncedSearch, items.length]);

  useEffect(() => {
    if (!initialProductId || selectedProduct) return;
    fetch(`/api/products/${initialProductId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { item?: ProductItem } | null) => {
        if (data?.item) setSelectedProduct(data.item);
      })
      .catch(() => {});
  }, [initialProductId, selectedProduct]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchProducts = useCallback(
    async (
      status: ProductStatus | "all",
      search: string,
      offset = 0,
      append = false,
      options?: { silent?: boolean; limit?: number }
    ) => {
      const silent = options?.silent ?? false;
      if (!silent) {
        if (append) setLoadingMore(true);
        else setLoading(true);
      }

      try {
        const params = new URLSearchParams({
          status,
          search,
          limit: String(options?.limit ?? 30),
          offset: String(offset),
        });
        const res = await fetch(`/api/products?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: ProductItem[];
          totalFiltered: number;
          stats: ProductStatsResponse;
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
          const res = await fetch("/api/products/version", { cache: "no-store" });
          if (!res.ok) return;
          const data = (await res.json()) as { version?: string };
          if (data.version && data.version !== lastKnownVersionRef.current) {
            lastKnownVersionRef.current = data.version;
            shouldRefresh = true;
          }
        }

        if (!shouldRefresh) return;

        if (modalOpenRef.current) {
          pendingSyncRef.current = true;
          return;
        }

        const q = activeQueryRef.current;
        await fetchProducts(q.status, q.search, 0, false, {
          silent: true,
          limit: Math.min(q.loadedCount, 200),
        });
        setLiveToast(true);
      } catch {
        // Ignore transient network errors
      } finally {
        checkingRef.current = false;
      }
    },
    [fetchProducts]
  );

  useEffect(() => {
    if (!liveToast) return;
    const t = setTimeout(() => setLiveToast(false), 3500);
    return () => clearTimeout(t);
  }, [liveToast]);

  useEffect(() => {
    if (selectedProduct === null && pendingSyncRef.current) {
      pendingSyncRef.current = false;
      void checkForUpdates(true);
    }
  }, [selectedProduct, checkForUpdates]);

  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const markActive = () => {
      const wasLongIdle = Date.now() - lastActivityAtRef.current > 15 * 60 * 1000;
      lastActivityAtRef.current = Date.now();
      if (wasLongIdle) scheduleNext(1000);
    };

    const scheduleNext = (overrideMs?: number) => {
      if (disposed) return;
      if (timerId) clearTimeout(timerId);
      if (document.visibilityState !== "visible") return;

      const idleMs = Date.now() - lastActivityAtRef.current;
      if (idleMs > 15 * 60 * 1000) return;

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
      bc = new BroadcastChannel("bunniies-products-sync");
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
    void fetchProducts(statusFilter, debouncedSearch, 0, false);
  }, [statusFilter, debouncedSearch, hasInteracted, fetchProducts]);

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
                สินค้าวางขายหน้าร้าน • อัปเดตโดยเจ้าของร้านโดยตรง
              </p>
            </div>
          </Link>

          <Link
            href={isOwnerAuthenticated ? "/admin?tab=products" : "/admin/login"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition active:scale-95 shrink-0 ${
              isOwnerAuthenticated
                ? "bg-rose-600 text-white shadow-sm shadow-rose-200 hover:bg-rose-700"
                : "border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100"
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{isOwnerAuthenticated ? "จัดการสินค้า" : "เจ้าของร้าน"}</span>
          </Link>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        <StoreNavTabs active="shop" productsCount={stats.total} />

        {/* Shop Banner */}
        <section className="rounded-3xl border border-rose-100 bg-gradient-to-br from-rose-50 via-white to-orange-50/60 p-5 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-rose-600 border border-rose-100 shadow-2xs">
                <Sparkles className="h-4 w-4" />
                <span>สินค้าหน้าร้าน Bunniies Store</span>
              </div>
              <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-zinc-900">
                เลือกชมสินค้าที่วางขายทั้งหมด
              </h2>
              <p className="mt-1 text-sm text-zinc-600">
                กดที่สินค้าเพื่อดูรูปภาพเพิ่มเติม รายละเอียด ราคา และช่องทางสั่งซื้อ
                หากสนใจหรือสอบถามเพิ่มเติม กดที่มาสคอตของร้านได้เลยหรือ Line : @549ipfcn มี@
              </p>
            </div>

            <div className="flex items-center gap-4 self-start sm:self-center rounded-2xl bg-white px-5 py-3.5 border border-rose-100 shadow-xs">
              <div>
                <p className="text-xs text-zinc-500">พร้อมส่ง</p>
                <p className="font-[family-name:var(--font-display)] text-2xl font-bold text-emerald-600">
                  {stats.available}
                </p>
              </div>
              <div className="h-9 w-px bg-rose-100" />
              <div>
                <p className="text-xs text-zinc-500">ทั้งหมด</p>
                <p className="font-[family-name:var(--font-display)] text-2xl font-bold text-rose-600">
                  {stats.total}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Filter & Search Bar */}
        <section className="sticky top-[65px] z-20 -mx-4 mt-5 bg-[#fffaf8]/95 px-4 py-3 backdrop-blur-md border-b border-rose-100/60 sm:static sm:mx-0 sm:mt-7 sm:bg-transparent sm:px-0 sm:py-0 sm:border-none">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {[
                { id: "all" as const, label: `ทั้งหมด (${stats.total})` },
                { id: "available" as const, label: `พร้อมส่ง (${stats.available})` },
                { id: "sold_out" as const, label: `สินค้าหมด (${stats.soldOut})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setHasInteracted(true);
                    setStatusFilter(tab.id);
                  }}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs sm:text-sm font-medium transition ${
                    statusFilter === tab.id
                      ? "border-rose-600 bg-rose-600 text-white shadow-xs"
                      : "border-rose-200 bg-white text-zinc-700 hover:bg-rose-50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setHasInteracted(true);
                  setSearchInput(e.target.value);
                }}
                placeholder="ค้นหาชื่อสินค้า หรือรายละเอียด..."
                className="w-full rounded-full border border-rose-200 bg-white py-2 pl-9 pr-8 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setHasInteracted(true);
                    setSearchInput("");
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:text-zinc-700"
                  aria-label="ล้างคำค้นหา"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Shopee-style Product Grid */}
        <section className="mt-5">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-2xl border border-rose-100 bg-white p-2 animate-pulse"
                >
                  <div className="aspect-square w-full rounded-xl bg-rose-100/60" />
                  <div className="mt-2.5 h-4 w-3/4 rounded bg-rose-100/70" />
                  <div className="mt-2 h-5 w-1/2 rounded bg-rose-100" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-rose-200 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-[family-name:var(--font-display)] text-lg font-semibold text-zinc-900">
                {debouncedSearch
                  ? "ไม่พบสินค้าที่ตรงกับคำค้นหา"
                  : "ยังไม่มีสินค้าวางขายในขณะนี้"}
              </h3>
              <p className="mt-1.5 text-sm text-zinc-500">
                {debouncedSearch
                  ? "ลองเปลี่ยนคำค้นหาหรือเลือกดูสินค้าทั้งหมด"
                  : "เจ้าของร้านสามารถเข้าสู่ระบบเพื่อลงขายสินค้าได้ทันที"}
              </p>
              {isOwnerAuthenticated && (
                <Link
                  href="/admin?tab=products"
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-rose-700"
                >
                  ไปหน้าลงขายสินค้า
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5">
                {items.map((product) => {
                  const coverUrl = product.image_urls[0];
                  const isSoldOut = product.status === "sold_out";
                  return (
                    <article
                      key={product.id}
                      onClick={() => setSelectedProduct(product)}
                      className="group cursor-pointer overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md active:scale-[0.99] flex flex-col"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-zinc-100">
                        {coverUrl && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={coverUrl}
                            alt={product.name}
                            loading="lazy"
                            className={`h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] ${
                              isSoldOut ? "opacity-60 grayscale-[35%]" : ""
                            }`}
                          />
                        )}

                        {product.is_pinned && !isSoldOut && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-rose-600/90 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                            <Pin className="h-2.5 w-2.5" /> แนะนำ
                          </span>
                        )}

                        {isSoldOut && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                            <span className="rounded-full bg-zinc-900/85 px-3 py-1 text-xs font-semibold text-white">
                              สินค้าหมด
                            </span>
                          </div>
                        )}

                        {product.image_urls.length > 1 && (
                          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                            <Images className="h-3 w-3" />
                            {product.image_urls.length}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3.5">
                        <div>
                          <h3 className="text-xs sm:text-sm font-medium text-zinc-900 line-clamp-2 leading-snug min-h-[2.4em]">
                            {product.name}
                          </h3>
                          {product.description && (
                            <p className="mt-1 text-[11px] text-zinc-500 line-clamp-1">
                              {product.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-1">
                          <p className="font-[family-name:var(--font-display)] text-base sm:text-lg font-bold text-rose-600">
                            {formatPriceThb(product.price)}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isSoldOut
                                ? "bg-zinc-100 text-zinc-500"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {isSoldOut ? "หมด" : "พร้อมส่ง"}
                          </span>
                        </div>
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
                      fetchProducts(statusFilter, debouncedSearch, items.length, true)
                    }
                    className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white px-6 py-2.5 text-sm font-semibold text-rose-700 shadow-xs hover:bg-rose-50 disabled:opacity-50"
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
            © {new Date().getFullYear()} Bunniies Store • สินค้าหน้าร้านออนไลน์
          </p>
          <p>สินค้าทั้งหมดลงขายและดูแลโดยเจ้าของร้านเพียงผู้เดียว</p>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />

      {liveToast && (
        <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-full bg-zinc-900/90 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-xs">
          อัปเดตรายการสินค้าล่าสุดแล้ว
        </div>
      )}
    </div>
  );
}
