import React from "react";

export function BunniiesLogo({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-pink-500 to-rose-600 text-white shadow-sm shadow-rose-200 ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[72%] h-[72%]"
      >
        {/* Left & Right Bunny Ears */}
        <path
          d="M13 15.5C11.2 10.5 11.4 5.5 13.7 4.8C15.9 4.1 17.5 8.5 17.3 14.2"
          fill="currentColor"
          fillOpacity="0.95"
        />
        <path
          d="M23 15.5C24.8 10.5 24.6 5.5 22.3 4.8C20.1 4.1 18.5 8.5 18.7 14.2"
          fill="currentColor"
          fillOpacity="0.95"
        />
        {/* Bunny Head */}
        <ellipse cx="18" cy="22.5" rx="9.5" ry="7.8" fill="currentColor" />
        {/* Eyes */}
        <circle cx="14.5" cy="22" r="1.25" fill="#BE185D" />
        <circle cx="21.5" cy="22" r="1.25" fill="#BE185D" />
        {/* Nose & Blush */}
        <ellipse cx="18" cy="24.2" rx="1.2" ry="0.85" fill="#FB7185" />
        <circle cx="11.8" cy="24.2" r="1.3" fill="#FDA4AF" fillOpacity="0.8" />
        <circle cx="24.2" cy="24.2" r="1.3" fill="#FDA4AF" fillOpacity="0.8" />
      </svg>
    </div>
  );
}
