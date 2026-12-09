"use client";

import React, { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Pin, X } from "lucide-react";
import { CATEGORY_MAP } from "@/lib/categories";
import { formatThaiDateTime } from "@/lib/format";
import type { CreditItem } from "@/types/credit";

interface CreditLightboxProps {
  items: CreditItem[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export function CreditLightbox({
  items,
  activeIndex,
  onClose,
  onChangeIndex,
}: CreditLightboxProps) {
  const touchStartX = useRef<number | null>(null);

  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const item = isOpen ? items[activeIndex] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      }
      if (e.key === "ArrowRight" && activeIndex < items.length - 1) {
        onChangeIndex(activeIndex + 1);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, activeIndex, items.length, onClose, onChangeIndex]);

  if (!isOpen || !item || activeIndex === null) return null;

  const category = CATEGORY_MAP[item.category];
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex < items.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="ดูรูปภาพเครดิตขนาดเต็ม"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = endX - touchStartX.current;
        touchStartX.current = null;
        if (delta > 55 && hasPrev) onChangeIndex(activeIndex - 1);
        if (delta < -55 && hasNext) onChangeIndex(activeIndex + 1);
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-white/80">
          <span className="font-medium text-white">
            {activeIndex + 1} / {items.length}
          </span>
          <span className="text-white/40">•</span>
          <span>{formatThaiDateTime(item.created_at)}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 active:scale-95 transition"
          aria-label="ปิดหน้าต่าง"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Image Area */}
      <div
        className="relative flex-1 flex items-center justify-center p-3 sm:p-6 overflow-hidden select-none"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {hasPrev && (
          <button
            type="button"
            onClick={() => onChangeIndex(activeIndex - 1)}
            className="hidden sm:inline-flex absolute left-4 z-10 h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition"
            aria-label="รูปก่อนหน้า"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.image_url}
          alt={item.title || category.label}
          className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
        />

        {hasNext && (
          <button
            type="button"
            onClick={() => onChangeIndex(activeIndex + 1)}
            className="hidden sm:inline-flex absolute right-4 z-10 h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition"
            aria-label="รูปถัดไป"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Bottom Info & Mobile Navigation */}
      <div className="border-t border-white/10 bg-zinc-950/90 px-4 py-3.5 sm:px-6">
        <div className="mx-auto max-w-2xl flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
                <span className={`h-2 w-2 rounded-full ${category.dotColor}`} />
                {category.label}
              </span>
              {item.is_pinned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-200 border border-rose-400/30">
                  <Pin className="h-3 w-3" /> ปักหมุด
                </span>
              )}
              {item.amount_text && (
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-200 border border-emerald-400/30">
                  {item.amount_text}
                </span>
              )}
            </div>

            {/* Mobile Prev / Next buttons */}
            <div className="flex sm:hidden items-center gap-2">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={() => hasPrev && onChangeIndex(activeIndex - 1)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
                aria-label="ก่อนหน้า"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                disabled={!hasNext}
                onClick={() => hasNext && onChangeIndex(activeIndex + 1)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
                aria-label="ถัดไป"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          {(item.title || item.note) && (
            <div className="text-sm text-white/90 leading-relaxed">
              {item.title && <p className="font-semibold text-white">{item.title}</p>}
              {item.note && <p className="text-white/75 text-xs sm:text-sm mt-0.5">{item.note}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
