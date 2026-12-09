"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  MessageCircle,
  Pin,
  Share2,
  X,
  ZoomIn,
} from "lucide-react";
import { formatPriceThb, formatThaiDateTime } from "@/lib/format";
import type { ProductItem } from "@/types/product";

interface ProductDetailModalProps {
  product: ProductItem | null;
  onClose: () => void;
}

export function ProductDetailModal({ product, onClose }: ProductDetailModalProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copiedContact, setCopiedContact] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setActiveImageIdx(0);
    setZoomOpen(false);
    setCopiedContact(false);
    setCopiedLink(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (zoomOpen) setZoomOpen(false);
        else onClose();
      }
      if (e.key === "ArrowLeft" && activeImageIdx > 0) {
        setActiveImageIdx((i) => i - 1);
      }
      if (e.key === "ArrowRight" && activeImageIdx < product.image_urls.length - 1) {
        setActiveImageIdx((i) => i + 1);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [product, activeImageIdx, zoomOpen, onClose]);

  if (!product) return null;

  const images = product.image_urls;
  const totalImages = images.length;
  const currentUrl = images[activeImageIdx] ?? images[0];
  const isContactUrl =
    product.contact_info.startsWith("http://") ||
    product.contact_info.startsWith("https://");

  const handleCopyContact = async () => {
    try {
      await navigator.clipboard.writeText(product.contact_info);
      setCopiedContact(true);
      setTimeout(() => setCopiedContact(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareLink = async () => {
    const shareUrl = `${window.location.origin}/shop?product=${product.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${product.name} - Bunniies Store`,
          text: `${product.name} ราคา ${formatPriceThb(product.price)}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={(e) => {
        if (e.target === e.currentTarget && !zoomOpen) onClose();
      }}
    >
      <div className="relative flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-3xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between border-b border-rose-100 px-4 py-3 sm:px-6 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                product.status === "available"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-zinc-100 text-zinc-600 border border-zinc-200"
              }`}
            >
              {product.status === "available" ? "พร้อมส่ง" : "สินค้าหมด"}
            </span>
            <p className="truncate text-xs text-zinc-500">
              ลงขายเมื่อ {formatThaiDateTime(product.created_at)}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 transition"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>{copiedLink ? "คัดลอกลิงก์แล้ว" : "แชร์"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              aria-label="ปิดรายละเอียดสินค้า"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Left: Swipeable Image Carousel */}
            <div className="bg-zinc-50 p-3 sm:p-5 border-b md:border-b-0 md:border-r border-rose-100/70">
              <div
                className="relative aspect-square w-full overflow-hidden rounded-2xl bg-white border border-rose-100 select-none"
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  if (touchStartX.current === null) return;
                  const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
                  const delta = endX - touchStartX.current;
                  touchStartX.current = null;
                  if (delta > 50 && activeImageIdx > 0) setActiveImageIdx((i) => i - 1);
                  if (delta < -50 && activeImageIdx < totalImages - 1) {
                    setActiveImageIdx((i) => i + 1);
                  }
                }}
              >
                {currentUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={currentUrl}
                    alt={`${product.name} รูปที่ ${activeImageIdx + 1}`}
                    onClick={() => setZoomOpen(true)}
                    className="h-full w-full object-contain cursor-zoom-in"
                  />
                )}

                <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                  {activeImageIdx + 1} / {totalImages}
                </span>

                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="absolute left-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-zinc-700 shadow-xs hover:bg-white"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  <span>ขยายรูป</span>
                </button>

                {activeImageIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((i) => i - 1)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                    aria-label="รูปก่อนหน้า"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}

                {activeImageIdx < totalImages - 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((i) => i + 1)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                    aria-label="รูปถัดไป"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}
              </div>

              {/* Thumbnail Strip (up to 10 images) */}
              {totalImages > 1 && (
                <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {images.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                        idx === activeImageIdx
                          ? "border-rose-600 ring-2 ring-rose-200"
                          : "border-zinc-200 opacity-75 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`รูปย่อ ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Product Info (Shopee-style) */}
            <div className="p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {product.is_pinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      <Pin className="h-3 w-3" /> สินค้าแนะนำ
                    </span>
                  )}
                  <span className="text-xs font-medium text-zinc-400">
                    รูปภาพทั้งหมด {totalImages} รูป
                  </span>
                </div>

                <div className="mt-2.5 rounded-2xl bg-gradient-to-r from-rose-50 to-orange-50/70 px-4 py-3 border border-rose-100">
                  <p className="text-[11px] font-medium text-rose-700">ราคาสินค้า</p>
                  <p className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-rose-600">
                    {formatPriceThb(product.price)}
                  </p>
                </div>

                <h2 className="mt-4 font-[family-name:var(--font-display)] text-lg sm:text-xl font-bold text-zinc-900 leading-snug">
                  {product.name}
                </h2>

                <div className="mt-4 border-t border-rose-100 pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-2">
                    รายละเอียดสินค้า
                  </h3>
                  {product.description ? (
                    <p className="whitespace-pre-line text-sm text-zinc-700 leading-relaxed">
                      {product.description}
                    </p>
                  ) : (
                    <p className="text-sm text-zinc-400">ไม่มีรายละเอียดเพิ่มเติม</p>
                  )}
                </div>
              </div>

              {/* Contact / Order Action */}
              {product.contact_info && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5">
                  <p className="text-xs font-semibold text-zinc-700 mb-2 flex items-center gap-1.5">
                    <MessageCircle className="h-4 w-4 text-rose-600" />
                    <span>ช่องทางติดต่อ / สั่งซื้อกับร้าน</span>
                  </p>
                  {isContactUrl ? (
                    <a
                      href={product.contact_info}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 transition"
                    >
                      <span>ทักแชท / สั่งซื้อสินค้า</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 border border-rose-100">
                      <span className="text-sm font-medium text-zinc-900 truncate">
                        {product.contact_info}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyContact}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-200"
                      >
                        {copiedContact ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> คัดลอกแล้ว
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> คัดลอก
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Image Zoom Overlay */}
      {zoomOpen && currentUrl && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-black/95 text-white"
          onClick={() => setZoomOpen(false)}
        >
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs text-white/80">
              {activeImageIdx + 1} / {totalImages} • {product.name}
            </span>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15"
              aria-label="ปิดการซูม"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentUrl}
              alt={product.name}
              className="max-h-full max-w-full object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
}
