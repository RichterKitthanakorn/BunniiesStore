import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedOwner } from "@/lib/auth";
import {
  getCreditStats,
  getPostgresUrl,
  getProductStats,
  listCredits,
  listProducts,
  parseProductImages,
} from "@/lib/db";
import { getImageUrl, isBlobStorageEnabled } from "@/lib/storage";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [owner, resolvedSearch] = await Promise.all([
    getAuthenticatedOwner(),
    searchParams,
  ]);
  if (!owner) {
    redirect("/admin/login");
  }

  const initialTab = resolvedSearch.tab === "products" ? "products" : "credits";

  const isVercel = process.env.VERCEL === "1";
  const missingServices: string[] = [];
  if (isVercel && !getPostgresUrl()) {
    missingServices.push("Neon Postgres (DATABASE_URL / POSTGRES_URL)");
  }
  if (isVercel && !isBlobStorageEnabled()) {
    missingServices.push("Vercel Blob (BLOB_READ_WRITE_TOKEN)");
  }

  let items: Awaited<ReturnType<typeof listCredits>>["items"] = [];
  let totalFiltered = 0;
  let stats: Awaited<ReturnType<typeof getCreditStats>> = {
    total: 0,
    byCategory: {
      "bank-to-truemoney": 0,
      "icloud-pawn": 0,
      "credit-exchange": 0,
      "product-sales": 0,
    },
  };

  let products: Awaited<ReturnType<typeof listProducts>>["items"] = [];
  let productsTotalFiltered = 0;
  let productStats: Awaited<ReturnType<typeof getProductStats>> = {
    total: 0,
    available: 0,
    soldOut: 0,
  };

  let setupError: string | null = null;

  if (missingServices.length > 0) {
    setupError = `ยังไม่ได้เชื่อมต่อ ${missingServices.join(" และ ")} ใน Vercel Storage`;
  } else {
    try {
      const [creditList, creditStatsRes, productList, productStatsRes] = await Promise.all([
        listCredits({ category: "all", limit: 60, offset: 0 }),
        getCreditStats(),
        listProducts({ status: "all", limit: 60, offset: 0 }),
        getProductStats(),
      ]);
      items = creditList.items;
      totalFiltered = creditList.totalFiltered;
      stats = creditStatsRes;
      products = productList.items;
      productsTotalFiltered = productList.totalFiltered;
      productStats = productStatsRes;
    } catch (error) {
      setupError =
        error instanceof Error
          ? error.message
          : "ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาตรวจสอบค่า Vercel Storage";
    }
  }

  const serializedItems = items.map((item) => ({
    ...item,
    is_pinned: Boolean(item.is_pinned),
    image_url: getImageUrl(item.image_filename),
  }));

  const serializedProducts = products.map((product) => {
    const images = parseProductImages(product.images_json);
    return {
      id: product.id,
      name: product.name,
      price: Number(product.price),
      description: product.description,
      images,
      image_urls: images.map(getImageUrl),
      status: product.status,
      contact_info: product.contact_info,
      is_pinned: Boolean(product.is_pinned),
      created_at: product.created_at,
      updated_at: product.updated_at,
    };
  });

  return (
    <AdminDashboard
      ownerUsername={owner.sub}
      initialTab={initialTab}
      initialItems={serializedItems}
      initialTotalFiltered={totalFiltered}
      initialStats={stats}
      initialProducts={serializedProducts}
      initialProductsTotalFiltered={productsTotalFiltered}
      initialProductStats={productStats}
      setupError={setupError}
    />
  );
}
