"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Cloud,
  CreditCard,
  ExternalLink,
  ImagePlus,
  LogOut,
  Pencil,
  Pin,
  PinOff,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  CATEGORY_MAP,
  CREDIT_CATEGORIES,
  type CreditCategoryId,
} from "@/lib/categories";
import { formatThaiDateTime } from "@/lib/format";
import { compressImageForUpload } from "@/lib/image-compress";
import type { CreditItem, CreditStatsResponse } from "@/types/credit";
import type { ProductItem, ProductStatsResponse } from "@/types/product";
import { AdminProductManager } from "./AdminProductManager";
import { BunniiesLogo } from "./BunniiesLogo";

interface AdminDashboardProps {
  ownerUsername: string;
  initialTab?: "credits" | "products";
  initialItems: CreditItem[];
  initialTotalFiltered: number;
  initialStats: CreditStatsResponse;
  initialProducts: ProductItem[];
  initialProductsTotalFiltered: number;
  initialProductStats: ProductStatsResponse;
  setupError?: string | null;
}

interface PreviewFile {
  file: File;
  previewUrl: string;
}

const CATEGORY_ICON: Record<CreditCategoryId, React.ReactNode> = {
  "bank-to-truemoney": <ArrowRightLeft className="h-4 w-4" />,
  "icloud-pawn": <Cloud className="h-4 w-4" />,
  "credit-exchange": <CreditCard className="h-4 w-4" />,
  "product-sales": <ShoppingBag className="h-4 w-4" />,
};

export function AdminDashboard({
  ownerUsername,
  initialTab = "credits",
  initialItems,
  initialTotalFiltered,
  initialStats,
  initialProducts,
  initialProductsTotalFiltered,
  initialProductStats,
  setupError,
}: AdminDashboardProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<"credits" | "products">(initialTab);
  const [items, setItems] = useState<CreditItem[]>(initialItems);
  const [totalFiltered, setTotalFiltered] = useState<number>(initialTotalFiltered);
  const [stats, setStats] = useState<CreditStatsResponse>(initialStats);

  // Upload state
  const [selectedFiles, setSelectedFiles] = useState<PreviewFile[]>([]);
  const [uploadCategory, setUploadCategory] =
    useState<CreditCategoryId>("bank-to-truemoney");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadAmount, setUploadAmount] = useState("");
  const [uploadNote, setUploadNote] = useState("");
  const [uploadPinned, setUploadPinned] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Filter state
  const [filterCategory, setFilterCategory] = useState<CreditCategoryId | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [hasFilteredOnce, setHasFilteredOnce] = useState(false);

  // Edit modal state
  const [editingItem, setEditingItem] = useState<CreditItem | null>(null);
  const [editCategory, setEditCategory] =
    useState<CreditCategoryId>("bank-to-truemoney");
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editPinned, setEditPinned] = useState(false);
  const [editReplacementFile, setEditReplacementFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation state
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    return () => {
      selectedFiles.forEach((pf) => URL.revokeObjectURL(pf.previewUrl));
    };
  }, [selectedFiles]);

  const notifyStorefrontSync = useCallback(() => {
    if (typeof BroadcastChannel !== "undefined") {
      try {
        const bc = new BroadcastChannel("bunniies-credits-sync");
        bc.postMessage({ type: "updated" });
        bc.close();
      } catch {
        // Ignore if BroadcastChannel is blocked
      }
    }
  }, []);

  const reloadList = useCallback(
    async (category = filterCategory, search = debouncedSearch) => {
      setLoadingList(true);
      try {
        const params = new URLSearchParams({
          category,
          search,
          limit: "60",
          offset: "0",
        });
        const res = await fetch(`/api/credits?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: CreditItem[];
          totalFiltered: number;
          stats: CreditStatsResponse;
        };
        setItems(data.items);
        setTotalFiltered(data.totalFiltered);
        setStats(data.stats);
      } finally {
        setLoadingList(false);
      }
    },
    [filterCategory, debouncedSearch]
  );

  useEffect(() => {
    if (!hasFilteredOnce) return;
    void reloadList(filterCategory, debouncedSearch);
  }, [filterCategory, debouncedSearch, hasFilteredOnce, reloadList]);

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming: PreviewFile[] = [];
    for (const file of Array.from(fileList)) {
      if (file.type.startsWith("image/")) {
        incoming.push({
          file,
          previewUrl: URL.createObjectURL(file),
        });
      }
    }
    setSelectedFiles((prev) => [...prev, ...incoming].slice(0, 20));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((prev) => {
      const copy = [...prev];
      const removed = copy.splice(index, 1)[0];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return copy;
    });
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (selectedFiles.length === 0) {
      setBanner({ type: "error", text: "กรุณาเลือกรูปภาพเครดิตอย่างน้อย 1 รูป" });
      return;
    }

    setUploading(true);
    setUploadProgress({ current: 0, total: selectedFiles.length });
    let uploadedCount = 0;

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        setUploadProgress({ current: i + 1, total: selectedFiles.length });
        const compressedFile = await compressImageForUpload(selectedFiles[i].file);

        const formData = new FormData();
        formData.append("category", uploadCategory);
        formData.append("title", uploadTitle);
        formData.append("amount_text", uploadAmount);
        formData.append("note", uploadNote);
        formData.append("is_pinned", uploadPinned ? "true" : "false");
        formData.append("images", compressedFile);

        const res = await fetch("/api/credits", {
          method: "POST",
          body: formData,
        });

        const data = (await res.json()) as {
          ok?: boolean;
          count?: number;
          error?: string;
        };

        if (res.status === 401) {
          router.push("/admin/login");
          return;
        }

        if (!res.ok) {
          setBanner({
            type: "error",
            text:
              uploadedCount > 0
                ? `อัปโหลดสำเร็จแล้ว ${uploadedCount} รูป แต่รูปที่ ${i + 1} ไม่สำเร็จ: ${data.error || "เกิดข้อผิดพลาด"}`
                : data.error || "อัปโหลดไม่สำเร็จ",
          });
          if (uploadedCount > 0) {
            await reloadList(filterCategory, debouncedSearch);
          }
          return;
        }

        uploadedCount += 1;
      }

      selectedFiles.forEach((pf) => URL.revokeObjectURL(pf.previewUrl));
      setSelectedFiles([]);
      setUploadTitle("");
      setUploadAmount("");
      setUploadNote("");
      setUploadPinned(false);

      setBanner({
        type: "success",
        text: `บันทึกเครดิตเรียบร้อยแล้ว (${uploadedCount} รูป)`,
      });

      await reloadList(filterCategory, debouncedSearch);
      notifyStorefrontSync();
    } catch {
      setBanner({ type: "error", text: "เกิดข้อผิดพลาดระหว่างอัปโหลด กรุณาลองใหม่" });
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const openEditModal = (item: CreditItem) => {
    setEditingItem(item);
    setEditCategory(item.category);
    setEditTitle(item.title);
    setEditAmount(item.amount_text);
    setEditNote(item.note);
    setEditPinned(item.is_pinned);
    setEditReplacementFile(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSavingEdit(true);

    try {
      const formData = new FormData();
      formData.append("category", editCategory);
      formData.append("title", editTitle);
      formData.append("amount_text", editAmount);
      formData.append("note", editNote);
      formData.append("is_pinned", editPinned ? "true" : "false");
      if (editReplacementFile) {
        const compressed = await compressImageForUpload(editReplacementFile);
        formData.append("image", compressed);
      }

      const res = await fetch(`/api/credits/${editingItem.id}`, {
        method: "PATCH",
        body: formData,
      });

      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "แก้ไขข้อมูลไม่สำเร็จ" });
        return;
      }

      setEditingItem(null);
      setBanner({ type: "success", text: "แก้ไขข้อมูลเครดิตเรียบร้อยแล้ว" });
      await reloadList(filterCategory, debouncedSearch);
      notifyStorefrontSync();
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePin = async (item: CreditItem) => {
    const res = await fetch(`/api/credits/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_pinned: !item.is_pinned }),
    });
    if (res.status === 401) {
      router.push("/admin/login");
      return;
    }
    if (res.ok) {
      await reloadList(filterCategory, debouncedSearch);
      notifyStorefrontSync();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/credits/${id}`, { method: "DELETE" });
    if (res.status === 401) {
      router.push("/admin/login");
      return;
    }
    if (res.ok) {
      setDeletingId(null);
      setBanner({ type: "success", text: "ลบรายการเครดิตเรียบร้อยแล้ว" });
      await reloadList(filterCategory, debouncedSearch);
      notifyStorefrontSync();
    } else {
      setBanner({ type: "error", text: "ไม่สามารถลบรายการได้" });
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#fffaf8] pb-12">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-rose-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <BunniiesLogo className="h-9 w-9 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-[family-name:var(--font-display)] text-base sm:text-lg font-bold text-zinc-900 truncate">
                จัดการร้าน Bunniies Store
              </h1>
              <p className="text-[11px] text-zinc-500 truncate">
                เจ้าของร้าน: <span className="font-semibold text-rose-600">{ownerUsername}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={activeTab === "products" ? "/shop" : "/"}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-rose-50 transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">ดูหน้าเว็บ</span>
              <span className="sm:hidden">หน้าร้าน</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>ออก</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7 space-y-6">
        {/* Vercel Storage Setup Warning */}
        {setupError && (
          <div className="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-amber-950 shadow-xs">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div className="space-y-1.5 text-sm">
                <p className="font-bold">ยังตั้งค่า Vercel Storage ไม่ครบ</p>
                <p className="text-amber-900">{setupError}</p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  วิธีแก้ไข: ไปที่หน้าโปรเจกต์บน Vercel → แท็บ <strong>Storage</strong> → สร้างและเชื่อมต่อทั้ง <strong>Neon (Postgres)</strong> และ <strong>Blob</strong> จากนั้นไปที่แท็บ <strong>Deployments</strong> แล้วกด <strong>Redeploy</strong> 1 ครั้งครับ
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Admin Section Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-rose-100 bg-white p-1.5 shadow-2xs sm:inline-grid sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab("credits")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
              activeTab === "credits"
                ? "bg-rose-600 text-white shadow-xs"
                : "text-zinc-600 hover:bg-rose-50 hover:text-rose-700"
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>จัดการเครดิต ({stats.total})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
              activeTab === "products"
                ? "bg-rose-600 text-white shadow-xs"
                : "text-zinc-600 hover:bg-rose-50 hover:text-rose-700"
            }`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span>สินค้าวางขาย ({initialProductStats.total})</span>
          </button>
        </div>

        {activeTab === "products" ? (
          <AdminProductManager
            initialItems={initialProducts}
            initialTotalFiltered={initialProductsTotalFiltered}
            initialStats={initialProductStats}
          />
        ) : (
          <>
            {/* Status Banner */}
        {banner && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
              banner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="rounded-lg p-1 hover:bg-black/5"
              aria-label="ปิดการแจ้งเตือน"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Stats Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 sm:gap-3">
          <div className="rounded-2xl border border-rose-100 bg-white p-3.5">
            <p className="text-xs text-zinc-500">รวมทั้งหมด</p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold text-rose-600">
              {stats.total}
            </p>
          </div>
          {CREDIT_CATEGORIES.map((cat) => (
            <div key={cat.id} className="rounded-2xl border border-rose-100 bg-white p-3.5">
              <p className="text-xs text-zinc-500 truncate">{cat.shortLabel}</p>
              <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold text-zinc-900">
                {stats.byCategory[cat.id] ?? 0}
              </p>
            </div>
          ))}
        </div>

        {/* Upload New Credit Images Card */}
        <section className="rounded-3xl border border-rose-100 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
                เพิ่มรูปภาพเครดิตใหม่
              </h2>
              <p className="text-xs text-zinc-500">
                เลือกจากมือถือได้ทีละหลายรูป (สูงสุดครั้งละ 20 รูป • ไม่เกิน 10MB/รูป)
              </p>
            </div>
          </div>

          <form onSubmit={handleUploadSubmit} className="mt-5 space-y-5">
            {/* Step 1: Category Picker */}
            <div>
              <label className="block text-sm font-semibold text-zinc-800 mb-2">
                1. เลือกหมวดหมู่เครดิต
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {CREDIT_CATEGORIES.map((cat) => {
                  const active = uploadCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setUploadCategory(cat.id)}
                      className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-left transition ${
                        active
                          ? "border-rose-500 bg-rose-50 text-rose-900 ring-2 ring-rose-200"
                          : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                      }`}
                    >
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${cat.badgeBg}`}
                      >
                        {CATEGORY_ICON[cat.id]}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{cat.shortLabel}</p>
                        <p className="text-[11px] text-zinc-500 truncate">{cat.label}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Image File Picker */}
            <div>
              <label className="block text-sm font-semibold text-zinc-800 mb-2">
                2. เลือกรูปสลิป / รูปหลักฐานเครดิต
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="hidden"
                id="credit-image-input"
              />
              <label
                htmlFor="credit-image-input"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilesSelected(e.dataTransfer.files);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/40 px-4 py-7 text-center hover:border-rose-400 hover:bg-rose-50/70 transition"
              >
                <ImagePlus className="h-8 w-8 text-rose-500" />
                <p className="mt-2 text-sm font-semibold text-zinc-800">
                  แตะเพื่อเลือกรูปภาพจากเครื่อง
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  รองรับ JPG, PNG, WebP, GIF • กดเลือกได้หลายรูปพร้อมกัน
                </p>
              </label>

              {selectedFiles.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {selectedFiles.map((pf, index) => (
                    <div
                      key={pf.previewUrl}
                      className="relative aspect-square overflow-hidden rounded-xl border border-rose-100 bg-zinc-100"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pf.previewUrl}
                        alt={`ตัวอย่างรูป ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeSelectedFile(index)}
                        className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                        aria-label="ลบรูปนี้"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 3: Optional Details */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="upload-title"
                  className="block text-xs font-medium text-zinc-600 mb-1"
                >
                  หัวข้อ / ชื่อรายการ (ไม่บังคับ)
                </label>
                <input
                  id="upload-title"
                  type="text"
                  maxLength={120}
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="เช่น โอนเข้าทรูมันนี่เรียบร้อย ขอบคุณลูกค้า"
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
                />
              </div>

              <div>
                <label
                  htmlFor="upload-amount"
                  className="block text-xs font-medium text-zinc-600 mb-1"
                >
                  ยอดเงิน / รายละเอียดสั้นๆ (ไม่บังคับ)
                </label>
                <input
                  id="upload-amount"
                  type="text"
                  maxLength={60}
                  value={uploadAmount}
                  onChange={(e) => setUploadAmount(e.target.value)}
                  placeholder="เช่น 1,500 บาท"
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="upload-note"
                className="block text-xs font-medium text-zinc-600 mb-1"
              >
                หมายเหตุ / รีวิวเพิ่มเติม (ไม่บังคับ)
              </label>
              <textarea
                id="upload-note"
                rows={2}
                maxLength={500}
                value={uploadNote}
                onChange={(e) => setUploadNote(e.target.value)}
                placeholder="ใส่รายละเอียดเพิ่มเติมได้ตามต้องการ..."
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
              <label className="inline-flex items-center gap-2.5 text-sm text-zinc-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={uploadPinned}
                  onChange={(e) => setUploadPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                />
                <span>ปักหมุดแสดงไว้ด้านบนสุด (แนะนำ)</span>
              </label>

              <button
                type="submit"
                disabled={uploading || selectedFiles.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-rose-200 hover:bg-rose-700 disabled:opacity-50 transition"
              >
                <Upload className="h-4 w-4" />
                <span>
                  {uploading
                    ? uploadProgress
                      ? `กำลังอัปโหลดรูปที่ ${uploadProgress.current}/${uploadProgress.total}...`
                      : "กำลังอัปโหลด..."
                    : selectedFiles.length > 0
                    ? `บันทึกรูปภาพ (${selectedFiles.length} รูป)`
                    : "บันทึกรูปภาพเครดิต"}
                </span>
              </button>
            </div>
          </form>
        </section>

        {/* Manage Existing Credits */}
        <section className="rounded-3xl border border-rose-100 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
              รายการเครดิตทั้งหมด ({totalFiltered})
            </h2>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setHasFilteredOnce(true);
                  setSearchInput(e.target.value);
                }}
                placeholder="ค้นหารายการ..."
                className="w-full rounded-full border border-zinc-200 py-2 pl-9 pr-4 text-sm focus:border-rose-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => {
                setHasFilteredOnce(true);
                setFilterCategory("all");
              }}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                filterCategory === "all"
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              ทั้งหมด
            </button>
            {CREDIT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setHasFilteredOnce(true);
                  setFilterCategory(cat.id);
                }}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                  filterCategory === cat.id
                    ? cat.activeBg
                    : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {cat.shortLabel}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {loadingList ? (
              <p className="py-10 text-center text-sm text-zinc-500">กำลังโหลดข้อมูล...</p>
            ) : items.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">
                ยังไม่มีรายการเครดิตในหมวดนี้
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => {
                  const cat = CATEGORY_MAP[item.category];
                  return (
                    <div
                      key={item.id}
                      className="flex gap-3 rounded-2xl border border-rose-100 bg-rose-50/20 p-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_url}
                        alt={item.title || cat.label}
                        className="h-24 w-20 shrink-0 rounded-xl object-cover bg-zinc-100 border border-rose-100"
                      />

                      <div className="flex flex-1 flex-col justify-between min-w-0">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${cat.badgeBg}`}
                            >
                              {cat.shortLabel}
                            </span>
                            {item.is_pinned && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-medium text-white">
                                <Pin className="h-2.5 w-2.5" /> ปักหมุด
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-xs font-semibold text-zinc-900 truncate">
                            {item.title || "(ไม่มีหัวข้อ)"}
                          </p>
                          {item.amount_text && (
                            <p className="text-xs font-semibold text-emerald-700 truncate">
                              {item.amount_text}
                            </p>
                          )}
                          <p className="mt-0.5 text-[10px] text-zinc-400">
                            {formatThaiDateTime(item.created_at)}
                          </p>
                        </div>

                        <div className="mt-2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleTogglePin(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                            title={item.is_pinned ? "เลิกปักหมุด" : "ปักหมุด"}
                          >
                            {item.is_pinned ? (
                              <PinOff className="h-3 w-3" />
                            ) : (
                              <Pin className="h-3 w-3" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>แก้ไข</span>
                          </button>

                          {deletingId === item.id ? (
                            <div className="flex items-center gap-1 ml-auto">
                              <button
                                type="button"
                                onClick={() => handleDelete(item.id)}
                                className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                              >
                                ยืนยันลบ
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingId(null)}
                                className="rounded-lg bg-zinc-200 px-2 py-1.5 text-[11px] text-zinc-700"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeletingId(item.id)}
                              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>ลบ</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
          </>
        )}
      </main>

      {/* Edit Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
                แก้ไขรายการเครดิต
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  หมวดหมู่
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {CREDIT_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setEditCategory(cat.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        editCategory === cat.id
                          ? cat.activeBg
                          : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  หัวข้อ / ชื่อรายการ
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  ยอดเงิน / รายละเอียดสั้นๆ
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  หมายเหตุ
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  เปลี่ยนรูปภาพใหม่ (ถ้าไม่เปลี่ยนให้เว้นว่างไว้)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => setEditReplacementFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-zinc-600 file:mr-3 file:rounded-xl file:border-0 file:bg-rose-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-rose-700 hover:file:bg-rose-100"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
                <input
                  type="checkbox"
                  checked={editPinned}
                  onChange={(e) => setEditPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-rose-300 text-rose-600"
                />
                <span>ปักหมุดแสดงด้านบนสุด</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {savingEdit ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
