import React from "react";
import Link from "next/link";
import { ShieldCheck, ShoppingBag } from "lucide-react";

interface StoreNavTabsProps {
  active: "credits" | "shop";
  productsCount?: number;
}

export function StoreNavTabs({ active, productsCount }: StoreNavTabsProps) {
  return (
    <nav
      aria-label="เมนูหลักร้านค้า"
      className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-rose-100 bg-white p-1.5 shadow-2xs sm:inline-grid sm:w-auto"
    >
      <Link
        href="/"
        className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
          active === "credits"
            ? "bg-rose-600 text-white shadow-xs"
            : "text-zinc-600 hover:bg-rose-50 hover:text-rose-700"
        }`}
      >
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span>เครดิตของร้าน</span>
      </Link>

      <Link
        href="/shop"
        className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
          active === "shop"
            ? "bg-rose-600 text-white shadow-xs"
            : "text-zinc-600 hover:bg-rose-50 hover:text-rose-700"
        }`}
      >
        <ShoppingBag className="h-4 w-4 shrink-0" />
        <span>สินค้าวางขาย</span>
        {typeof productsCount === "number" && productsCount > 0 && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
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
