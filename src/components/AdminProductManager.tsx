"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ImagePlus,
  Images,
  Pencil,
  Pin,
  PinOff,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatPriceThb, formatThaiDateTime } from "@/lib/format";
import { compressImageForUpload } from "@/lib/image-compress";
import type {
  ProductItem,
  ProductStatsResponse,
  ProductStatus,
} from "@/types/product";

const MAX_PRODUCT_IMAGES = 10;

interface AdminProductManagerProps {
  initialItems: ProductItem[];
  initialTotalFiltered: number;
  initialStats: ProductStatsResponse;
}

interface NewPreviewImage {
  file: File;
  previewUrl: string;
}

type EditImageEntry =
  | { kind: "existing"; filename: string; previewUrl: string }
  | { kind: "new"; file: File; previewUrl: string };

export function AdminProductManager({
  initialItems,
  initialTotalFiltered,
  initialStats,
}: AdminProductManagerProps) {
  const router = useRouter();
  const createFileInputRef = useRef<HTMLInputElement | null>(null);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<ProductItem[]>(initialItems);
  const [totalFiltered, setTotalFiltered] = useState<number>(initialTotalFiltered);
  const [stats, setStats] = useState<ProductStatsResponse>(initialStats);

  // Create form state
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState<ProductStatus>("available");
  const [contactInfo, setContactInfo] = useState("");
  const [description, setDescription] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [selectedImages, setSelectedImages] = useState<NewPreviewImage[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Filter state
  const [filterStatus, setFilterStatus] = useState<ProductStatus | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [hasFilteredOnce, setHasFilteredOnce] = useState(false);

  // Edit modal state
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editStatus, setEditStatus] = useState<ProductStatus>("available");
  const [editContactInfo, setEditContactInfo] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPinned, setEditPinned] = useState(false);
  const [editImages, setEditImages] = useState<EditImageEntry[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editProgress, setEditProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    return () => {
      selectedImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
  }, [selectedImages]);

  const notifyShopSync = useCallback(() => {
    if (typeof BroadcastChannel !== "undefined") {
      try {
        const bc = new BroadcastChannel("bunniies-products-sync");
        bc.postMessage({ type: "updated" });
        bc.close();
      } catch {
        // Ignore
      }
    }
  }, []);

  const reloadProducts = useCallback(
    async (nextStatus = filterStatus, nextSearch = debouncedSearch) => {
      setLoadingList(true);
      try {
        const params = new URLSearchParams({
          status: nextStatus,
          search: nextSearch,
          limit: "60",
          offset: "0",
        });
        const res = await fetch(`/api/products?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: ProductItem[];
          totalFiltered: number;
          stats: ProductStatsResponse;
        };
        setItems(data.items);
        setTotalFiltered(data.totalFiltered);
        setStats(data.stats);
      } finally {
        setLoadingList(false);
      }
    },
    [filterStatus, debouncedSearch]
  );

  useEffect(() => {
    if (!hasFilteredOnce) return;
    void reloadProducts(filterStatus, debouncedSearch);
  }, [filterStatus, debouncedSearch, hasFilteredOnce, reloadProducts]);

  const uploadSingleFile = async (rawFile: File): Promise<string> => {
    const compressed = await compressImageForUpload(rawFile);
    const fd = new FormData();
    fd.append("image", compressed);

    const res = await fetch("/api/products/upload-image", {
      method: "POST",
      body: fd,
    });
    if (res.status === 401) {
      router.push("/admin/login");
      throw new Error("SESSION_EXPIRED");
    }
    const data = (await res.json()) as { filename?: string; error?: string };
    if (!res.ok || !data.filename) {
      throw new Error(data.error || "อัปโหลดรูปภาพไม่สำเร็จ");
    }
    return data.filename;
  };

  const handleSelectCreateFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming: NewPreviewImage[] = [];
    for (const file of Array.from(fileList)) {
      if (file.type.startsWith("image/")) {
        incoming.push({ file, previewUrl: URL.createObjectURL(file) });
      }
    }
    setSelectedImages((prev) => [...prev, ...incoming].slice(0, MAX_PRODUCT_IMAGES));
    if (createFileInputRef.current) createFileInputRef.current.value = "";
  };

  const removeCreateImage = (index: number) => {
    setSelectedImages((prev) => {
      const copy = [...prev];
      const removed = copy.splice(index, 1)[0];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return copy;
    });
  };

  const setCreateCoverImage = (index: number) => {
    if (index === 0) return;
    setSelectedImages((prev) => {
      const copy = [...prev];
      const [chosen] = copy.splice(index, 1);
      if (chosen) copy.unshift(chosen);
      return copy;
    });
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const trimmedName = name.trim();
    const numericPrice = Number(price);

    if (!trimmedName) {
      setBanner({ type: "error", text: "กรุณากรอกชื่อสินค้า" });
      return;
    }
    if (!price || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setBanner({ type: "error", text: "กรุณากรอกราคาสินค้าให้ถูกต้อง" });
      return;
    }
    if (selectedImages.length === 0) {
      setBanner({ type: "error", text: "กรุณาเลือกรูปสินค้าอย่างน้อย 1 รูป" });
      return;
    }

    setSaving(true);
    setUploadProgress({ current: 0, total: selectedImages.length });

    try {
      const uploadedFilenames: string[] = [];
      for (let i = 0; i < selectedImages.length; i++) {
        setUploadProgress({ current: i + 1, total: selectedImages.length });
        const fname = await uploadSingleFile(selectedImages[i].file);
        uploadedFilenames.push(fname);
      }

      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          price: numericPrice,
          description: description.trim(),
          status,
          contact_info: contactInfo.trim(),
          is_pinned: isPinned,
          images: uploadedFilenames,
        }),
      });

      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "ลงขายสินค้าไม่สำเร็จ" });
        return;
      }

      selectedImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      setSelectedImages([]);
      setName("");
      setPrice("");
      setStatus("available");
      setContactInfo("");
      setDescription("");
      setIsPinned(false);

      setBanner({ type: "success", text: `ลงขายสินค้า "${trimmedName}" เรียบร้อยแล้ว` });
      await reloadProducts(filterStatus, debouncedSearch);
      notifyShopSync();
    } catch (error) {
      if (error instanceof Error && error.message === "SESSION_EXPIRED") return;
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "เกิดข้อผิดพลาดในการลงขายสินค้า",
      });
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  };

  const openEditModal = (product: ProductItem) => {
    setEditingProduct(product);
    setEditName(product.name);
    setEditPrice(String(product.price));
    setEditStatus(product.status);
    setEditContactInfo(product.contact_info);
    setEditDescription(product.description);
    setEditPinned(product.is_pinned);
    setEditImages(
      product.images.map((fname, idx) => ({
        kind: "existing",
        filename: fname,
        previewUrl: product.image_urls[idx] ?? "",
      }))
    );
  };

  const closeEditModal = () => {
    editImages.forEach((entry) => {
      if (entry.kind === "new") URL.revokeObjectURL(entry.previewUrl);
    });
    setEditingProduct(null);
    setEditImages([]);
  };

  const handleSelectEditFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming: EditImageEntry[] = [];
    for (const file of Array.from(fileList)) {
      if (file.type.startsWith("image/")) {
        incoming.push({
          kind: "new",
          file,
          previewUrl: URL.createObjectURL(file),
        });
      }
    }
    setEditImages((prev) => [...prev, ...incoming].slice(0, MAX_PRODUCT_IMAGES));
    if (editFileInputRef.current) editFileInputRef.current.value = "";
  };

  const removeEditImage = (index: number) => {
    setEditImages((prev) => {
      const copy = [...prev];
      const removed = copy.splice(index, 1)[0];
      if (removed && removed.kind === "new") {
        URL.revokeObjectURL(removed.previewUrl);
      }
      return copy;
    });
  };

  const setEditCoverImage = (index: number) => {
    if (index === 0) return;
    setEditImages((prev) => {
      const copy = [...prev];
      const [chosen] = copy.splice(index, 1);
      if (chosen) copy.unshift(chosen);
      return copy;
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const trimmedName = editName.trim();
    const numericPrice = Number(editPrice);
    if (!trimmedName) {
      setBanner({ type: "error", text: "กรุณากรอกชื่อสินค้า" });
      return;
    }
    if (!editPrice || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setBanner({ type: "error", text: "กรุณากรอกราคาสินค้าให้ถูกต้อง" });
      return;
    }
    if (editImages.length === 0) {
      setBanner({ type: "error", text: "สินค้าต้องมีรูปภาพอย่างน้อย 1 รูป" });
      return;
    }

    setSavingEdit(true);
    const newFilesCount = editImages.filter((x) => x.kind === "new").length;
    if (newFilesCount > 0) {
      setEditProgress({ current: 0, total: newFilesCount });
    }

    try {
      const finalImages: string[] = [];
      let uploadedIdx = 0;

      for (const entry of editImages) {
        if (entry.kind === "existing") {
          finalImages.push(entry.filename);
        } else {
          uploadedIdx += 1;
          setEditProgress({ current: uploadedIdx, total: newFilesCount });
          const fname = await uploadSingleFile(entry.file);
          finalImages.push(fname);
        }
      }

      const res = await fetch(`/api/products/${editingProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          price: numericPrice,
          description: editDescription.trim(),
          status: editStatus,
          contact_info: editContactInfo.trim(),
          is_pinned: editPinned,
          images: finalImages,
        }),
      });

      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "แก้ไขสินค้าไม่สำเร็จ" });
        return;
      }

      closeEditModal();
      setBanner({ type: "success", text: "แก้ไขข้อมูลสินค้าเรียบร้อยแล้ว" });
      await reloadProducts(filterStatus, debouncedSearch);
      notifyShopSync();
    } catch (error) {
      if (error instanceof Error && error.message === "SESSION_EXPIRED") return;
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "แก้ไขสินค้าไม่สำเร็จ",
      });
    } finally {
      setSavingEdit(false);
      setEditProgress(null);
    }
  };

  const handleQuickToggleStatus = async (product: ProductItem) => {
    const nextStatus: ProductStatus =
      product.status === "available" ? "sold_out" : "available";
    const res = await fetch(`/api/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.status === 401) {
      router.push("/admin/login");
      return;
    }
    if (res.ok) {
      await reloadProducts(filterStatus, debouncedSearch);
      notifyShopSync();
    }
  };

  const handleTogglePin = async (product: ProductItem) => {
    const res = await fetch(`/api/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_pinned: !product.is_pinned }),
    });
    if (res.status === 401) {
      router.push("/admin/login");
      return;
    }
    if (res.ok) {
      await reloadProducts(filterStatus, debouncedSearch);
      notifyShopSync();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    if (res.status === 401) {
      router.push("/admin/login");
      return;
    }
    if (res.ok) {
      setDeletingId(null);
      setBanner({ type: "success", text: "ลบสินค้าเรียบร้อยแล้ว" });
      await reloadProducts(filterStatus, debouncedSearch);
      notifyShopSync();
    } else {
      setBanner({ type: "error", text: "ไม่สามารถลบสินค้าได้" });
    }
  };

  return (
    <div className="space-y-6">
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
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-rose-100 bg-white p-3.5">
          <p className="text-xs text-zinc-500">สินค้าทั้งหมด</p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold text-rose-600">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-100 bg-white p-3.5">
          <p className="text-xs text-zinc-500">พร้อมส่ง</p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold text-emerald-600">
            {stats.available}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-100 bg-white p-3.5">
          <p className="text-xs text-zinc-500">สินค้าหมด</p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold text-zinc-600">
            {stats.soldOut}
          </p>
        </div>
      </div>

      {/* Add Product Card */}
      <section className="rounded-3xl border border-rose-100 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
              ลงขายสินค้าใหม่
            </h2>
            <p className="text-xs text-zinc-500">
              ใส่รูปสินค้าได้สูงสุด {MAX_PRODUCT_IMAGES} รูป (รูปแรกจะเป็นรูปปก)
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateProduct} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="product-name"
                className="block text-xs font-semibold text-zinc-700 mb-1"
              >
                ชื่อสินค้า <span className="text-rose-500">*</span>
              </label>
              <input
                id="product-name"
                type="text"
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น iPhone 14 Pro Max 256GB สีม่วง เครื่องศูนย์ไทย"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
              />
            </div>

            <div>
              <label
                htmlFor="product-price"
                className="block text-xs font-semibold text-zinc-700 mb-1"
              >
                ราคา (บาท) <span className="text-rose-500">*</span>
              </label>
              <input
                id="product-price"
                type="number"
                required
                min="0"
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="เช่น 19900"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                สถานะสินค้า
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStatus("available")}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    status === "available"
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  พร้อมส่ง
                </button>
                <button
                  type="button"
                  onClick={() => setStatus("sold_out")}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    status === "sold_out"
                      ? "border-zinc-800 bg-zinc-800 text-white"
                      : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  สินค้าหมด
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="product-contact"
                className="block text-xs font-semibold text-zinc-700 mb-1"
              >
                ช่องทางติดต่อ / ลิงก์สั่งซื้อ (ไม่บังคับ)
              </label>
              <input
                id="product-contact"
                type="text"
                maxLength={250}
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="เช่น LINE: @bunniies หรือ https://line.me/..."
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="product-desc"
              className="block text-xs font-semibold text-zinc-700 mb-1"
            >
              รายละเอียดสินค้า
            </label>
            <textarea
              id="product-desc"
              rows={4}
              maxLength={3000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ระบุสเปค สภาพสินค้า อุปกรณ์ที่ได้ การรับประกัน หรือเงื่อนไขการจัดส่ง..."
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
            />
          </div>

          {/* Product Images (max 10) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-zinc-700">
                รูปภาพสินค้า <span className="text-rose-500">*</span>
              </label>
              <span className="text-xs font-medium text-zinc-500">
                {selectedImages.length} / {MAX_PRODUCT_IMAGES} รูป
              </span>
            </div>

            <input
              ref={createFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={(e) => handleSelectCreateFiles(e.target.files)}
              className="hidden"
              id="product-images-input"
            />

            {selectedImages.length < MAX_PRODUCT_IMAGES && (
              <label
                htmlFor="product-images-input"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleSelectCreateFiles(e.dataTransfer.files);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/40 px-4 py-6 text-center hover:border-rose-400 hover:bg-rose-50/70 transition"
              >
                <ImagePlus className="h-7 w-7 text-rose-500" />
                <p className="mt-1.5 text-sm font-semibold text-zinc-800">
                  แตะเพื่อเลือกรูปสินค้า (สูงสุด {MAX_PRODUCT_IMAGES} รูป)
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  เลือกได้หลายรูปพร้อมกัน • รูปแรกจะเป็นรูปปกสินค้า
                </p>
              </label>
            )}

            {selectedImages.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                {selectedImages.map((img, idx) => (
                  <div
                    key={img.previewUrl}
                    className="group relative aspect-square overflow-hidden rounded-xl border border-rose-100 bg-zinc-100"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.previewUrl}
                      alt={`รูปสินค้า ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    {idx === 0 ? (
                      <span className="absolute left-1 top-1 rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        ปก
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCreateCoverImage(idx)}
                        className="absolute left-1 bottom-1 inline-flex items-center gap-0.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-black"
                        title="ตั้งเป็นรูปปก"
                      >
                        <Star className="h-2.5 w-2.5" /> ตั้งปก
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeCreateImage(idx)}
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

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
            <label className="inline-flex items-center gap-2.5 text-sm text-zinc-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="h-4 w-4 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
              />
              <span>ปักหมุดเป็นสินค้าแนะนำ</span>
            </label>

            <button
              type="submit"
              disabled={saving || selectedImages.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-rose-200 hover:bg-rose-700 disabled:opacity-50 transition"
            >
              <Upload className="h-4 w-4" />
              <span>
                {saving
                  ? uploadProgress
                    ? `กำลังอัปโหลดรูปที่ ${uploadProgress.current}/${uploadProgress.total}...`
                    : "กำลังบันทึกสินค้า..."
                  : "ลงขายสินค้า"}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Product List Manager */}
      <section className="rounded-3xl border border-rose-100 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
            สินค้าในร้านทั้งหมด ({totalFiltered})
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
              placeholder="ค้นหาสินค้า..."
              className="w-full rounded-full border border-zinc-200 py-2 pl-9 pr-4 text-sm focus:border-rose-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: "all" as const, label: "ทั้งหมด" },
            { id: "available" as const, label: "พร้อมส่ง" },
            { id: "sold_out" as const, label: "สินค้าหมด" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setHasFilteredOnce(true);
                setFilterStatus(tab.id);
              }}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                filterStatus === tab.id
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {loadingList ? (
            <p className="py-10 text-center text-sm text-zinc-500">กำลังโหลดข้อมูล...</p>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              ยังไม่มีสินค้าในหมวดนี้
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((product) => (
                <div
                  key={product.id}
                  className="flex gap-3 rounded-2xl border border-rose-100 bg-rose-50/20 p-3"
                >
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-zinc-100 border border-rose-100">
                    {product.image_urls[0] && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={product.image_urls[0]}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute right-1 bottom-1 inline-flex items-center gap-0.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
                      <Images className="h-2.5 w-2.5" />
                      {product.image_urls.length}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickToggleStatus(product)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border transition ${
                            product.status === "available"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "border-zinc-200 bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                          }`}
                          title="กดเพื่อสลับสถานะ"
                        >
                          {product.status === "available" ? "พร้อมส่ง" : "สินค้าหมด"}
                        </button>
                        {product.is_pinned && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-medium text-white">
                            <Pin className="h-2.5 w-2.5" /> แนะนำ
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs font-semibold text-zinc-900 truncate">
                        {product.name}
                      </p>
                      <p className="text-sm font-bold text-rose-600">
                        {formatPriceThb(product.price)}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        {formatThaiDateTime(product.created_at)}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(product)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] text-zinc-700 hover:bg-zinc-50"
                        title={product.is_pinned ? "เลิกปักหมุด" : "ปักหมุด"}
                      >
                        {product.is_pinned ? (
                          <PinOff className="h-3 w-3" />
                        ) : (
                          <Pin className="h-3 w-3" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>แก้ไข</span>
                      </button>

                      {deletingId === product.id ? (
                        <div className="flex items-center gap-1 ml-auto">
                          <button
                            type="button"
                            onClick={() => handleDelete(product.id)}
                            className="rounded-lg bg-red-600 px-2 py-1.5 text-[11px] font-semibold text-white"
                          >
                            ยืนยัน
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
                          onClick={() => setDeletingId(product.id)}
                          className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>ลบ</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Edit Product Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-zinc-900">
                แก้ไขสินค้า
              </h3>
              <button
                type="button"
                onClick={closeEditModal}
                className="rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-600 mb-1">
                    ชื่อสินค้า
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">
                    ราคา (บาท)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditStatus("available")}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    editStatus === "available"
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-zinc-200 text-zinc-700"
                  }`}
                >
                  พร้อมส่ง
                </button>
                <button
                  type="button"
                  onClick={() => setEditStatus("sold_out")}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    editStatus === "sold_out"
                      ? "border-zinc-800 bg-zinc-800 text-white"
                      : "border-zinc-200 text-zinc-700"
                  }`}
                >
                  สินค้าหมด
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  ช่องทางติดต่อ / ลิงก์สั่งซื้อ
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={editContactInfo}
                  onChange={(e) => setEditContactInfo(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  รายละเอียดสินค้า
                </label>
                <textarea
                  rows={3}
                  maxLength={3000}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-base sm:text-sm focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-zinc-600">
                    รูปภาพสินค้า ({editImages.length} / {MAX_PRODUCT_IMAGES})
                  </label>
                  {editImages.length < MAX_PRODUCT_IMAGES && (
                    <>
                      <input
                        ref={editFileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        multiple
                        onChange={(e) => handleSelectEditFiles(e.target.files)}
                        className="hidden"
                        id="edit-product-images-input"
                      />
                      <label
                        htmlFor="edit-product-images-input"
                        className="cursor-pointer rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        + เพิ่มรูป
                      </label>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {editImages.map((entry, idx) => (
                    <div
                      key={`${entry.previewUrl}-${idx}`}
                      className="relative aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={entry.previewUrl}
                        alt={`รูปสินค้า ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      {idx === 0 ? (
                        <span className="absolute left-1 top-1 rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          ปก
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditCoverImage(idx)}
                          className="absolute left-1 bottom-1 inline-flex items-center gap-0.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] text-white"
                        >
                          <Star className="h-2.5 w-2.5" /> ตั้งปก
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeEditImage(idx)}
                        className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                        aria-label="ลบรูป"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
                <input
                  type="checkbox"
                  checked={editPinned}
                  onChange={(e) => setEditPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-rose-300 text-rose-600"
                />
                <span>ปักหมุดเป็นสินค้าแนะนำ</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || editImages.length === 0}
                  className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {savingEdit
                    ? editProgress
                      ? `อัปโหลดรูป ${editProgress.current}/${editProgress.total}...`
                      : "กำลังบันทึก..."
                    : "บันทึกการแก้ไข"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
