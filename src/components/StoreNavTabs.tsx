import React from "react";
import Link from "next/link";
import { ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";

interface StoreNavTabsProps {
  active: "credits" | "services" | "shop";
  productsCount?: number;
}

export function StoreNavTabs({ active, productsCount }: StoreNavTabsProps) {
  return (
    <nav
      aria-label="เมนูหลักร้านค้า"
      className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-rose-100 bg-white p-1.5 shadow-2xs sm:inline-grid sm:w-auto sm:gap-2"
    >
      <Link
        href="/"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-[11px] sm:px-4 sm:text-sm font-semibold transition ${
          active === "credits"
            ? "bg-rose-600 text-white shadow-xs"
            : "text-zinc-600 hover:bg-rose-50 hover:text-rose-700"
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
        <span className="truncate">
          <span className="sm:hidden">เครดิต</span>
          <span className="hidden sm:inline">เครดิตของร้าน</span>
        </span>
      </Link>

      <Link
        href="/services"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-[11px] sm:px-4 sm:text-sm font-semibold transition ${
          active === "services"
            ? "bg-rose-600 text-white shadow-xs"
            : "text-zinc-600 hover:bg-rose-50 hover:text-rose-700"
        }`}
      >
        <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
        <span className="truncate">
          <span className="sm:hidden">บริการร้าน</span>
          <span className="hidden sm:inline">บริการของร้าน</span>
        </span>
      </Link>

      <Link
        href="/shop"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-[11px] sm:px-4 sm:text-sm font-semibold transition ${
          active === "shop"
            ? "bg-rose-600 text-white shadow-xs"
            : "text-zinc-600 hover:bg-rose-50 hover:text-rose-700"
        }`}
      >
        <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
        <span className="truncate">
          <span className="sm:hidden">สินค้า</span>
          <span className="hidden sm:inline">สินค้าวางขาย</span>
        </span>
        {typeof productsCount === "number" && productsCount > 0 && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none shrink-0 ${
              active === "shop"
                ? "bg-white/20 text-white"
                : "bg-rose-100 text-rose-700"
            }`}
          >
            {productsCount}
          </span>
        )}
      </Link>
    </nav>
  );
}
