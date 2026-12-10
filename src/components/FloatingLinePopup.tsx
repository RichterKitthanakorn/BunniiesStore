"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircleHeart, X } from "lucide-react";

const LINE_OA_URL = "https://lin.ee/sU6BmMy";

export function FloatingLinePopup() {
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
    bounds: { minX: number; maxX: number; minY: number; maxY: number };
  }>({
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    moved: false,
    bounds: { minX: -9999, maxX: 0, minY: -9999, maxY: 0 },
  });
  const suppressNextClickRef = useRef(false);

  // Re-clamp offset if viewport resizes
  useEffect(() => {
    const handleResize = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const baseLeft = rect.left - offset.x;
      const baseTop = rect.top - offset.y;
      const margin = 8;
      const minX = margin - baseLeft;
      const maxX = window.innerWidth - margin - rect.width - baseLeft;
      const minY = margin - baseTop;
      const maxY = window.innerHeight - margin - rect.height - baseTop;

      setOffset((prev) => ({
        x: Math.min(Math.max(prev.x, minX), maxX),
        y: Math.min(Math.max(prev.y, minY), maxY),
      }));
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [offset.x, offset.y]);

  if (dismissed || pathname?.startsWith("/admin")) {
    return null;
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const el = containerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const baseLeft = rect.left - offset.x;
    const baseTop = rect.top - offset.y;
    const margin = 8;

    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: offset.x,
      originY: offset.y,
      moved: false,
      bounds: {
        minX: margin - baseLeft,
        maxX: window.innerWidth - margin - rect.width - baseLeft,
        minY: margin - baseTop,
        maxY: window.innerHeight - margin - rect.height - baseTop,
      },
    };

    el.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startClientX;
    const dy = e.clientY - state.startClientY;

    if (!state.moved && Math.hypot(dx, dy) > 6) {
      state.moved = true;
      setIsDragging(true);
    }

    if (state.moved) {
      const nextX = Math.min(
        Math.max(state.originX + dx, state.bounds.minX),
        state.bounds.maxX
      );
      const nextY = Math.min(
        Math.max(state.originY + dy, state.bounds.minY),
        state.bounds.maxY
      );
      setOffset({ x: nextX, y: nextY });
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (state.pointerId !== e.pointerId) return;

    if (state.moved) {
      suppressNextClickRef.current = true;
      setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 120);
    }

    state.pointerId = null;
    setIsDragging(false);

    if (containerRef.current?.hasPointerCapture(e.pointerId)) {
      containerRef.current.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      className={`fixed right-3 bottom-3 sm:right-5 sm:bottom-5 z-40 w-[132px] sm:w-[152px] touch-none select-none ${
        isDragging ? "cursor-grabbing scale-[1.03]" : "cursor-grab"
      } transition-transform duration-75`}
    >
      <div className="relative rounded-3xl border border-purple-200/90 bg-white/95 p-2 pt-2.5 shadow-xl shadow-purple-200/50 backdrop-blur-md">
        {/* Close (X) Button */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDismissed(true);
          }}
          className="absolute -right-2 -top-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border border-purple-200 bg-white text-zinc-500 shadow-md hover:bg-rose-50 hover:text-rose-600 active:scale-90 transition"
          aria-label="ปิดหน้าต่างสอบถาม"
          title="ปิด"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        {/* Clickable LINE OA Link */}
        <a
          href={LINE_OA_URL}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          onClick={(e) => {
            if (suppressNextClickRef.current) {
              e.preventDefault();
            }
          }}
          className="group block focus:outline-none"
        >
          <div className="relative mx-auto w-full overflow-hidden rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/line-mascot.png"
              alt="สอบถามได้ที่นี้ LINE Bunniies Store"
              draggable={false}
              className="w-full h-auto object-contain drop-shadow-xs transition-transform duration-200 group-hover:scale-[1.03]"
            />
          </div>

          <div className="mt-1.5 flex items-center justify-center gap-1 rounded-full bg-gradient-to-r from-violet-500 via-purple-500 to-pink-500 px-2.5 py-1.5 text-center shadow-sm shadow-purple-200 transition group-hover:brightness-105">
            <MessageCircleHeart className="h-3.5 w-3.5 shrink-0 text-white" />
            <span className="font-[family-name:var(--font-display)] text-[11px] sm:text-xs font-semibold tracking-wide text-white whitespace-nowrap">
              สอบถามได้ที่นี้
            </span>
          </div>
        </a>
      </div>
    </div>
  );
}
