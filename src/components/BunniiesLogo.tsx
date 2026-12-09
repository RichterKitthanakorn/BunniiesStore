import React from "react";

export function BunniiesLogo({ className = "w-10 h-10" }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center justify-center overflow-hidden rounded-full border border-indigo-100 bg-white shadow-sm shadow-indigo-100/80 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/bunniies-logo.jpg"
        alt="โลโก้ร้าน Bunniies Store"
        className="h-full w-full object-cover scale-[1.04]"
      />
    </div>
  );
}
