import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedOwner } from "@/lib/auth";
import { getCreditStats, getPostgresUrl, listCredits } from "@/lib/db";
import { getImageUrl, isBlobStorageEnabled } from "@/lib/storage";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    redirect("/admin/login");
  }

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
  let setupError: string | null = null;

  if (missingServices.length > 0) {
    setupError = `ยังไม่ได้เชื่อมต่อ ${missingServices.join(" และ ")} ใน Vercel Storage`;
  } else {
    try {
      const [listResult, statsResult] = await Promise.all([
        listCredits({ category: "all", limit: 60, offset: 0 }),
        getCreditStats(),
      ]);
      items = listResult.items;
      totalFiltered = listResult.totalFiltered;
      stats = statsResult;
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

  return (
    <AdminDashboard
      ownerUsername={owner.sub}
      initialItems={serializedItems}
      initialTotalFiltered={totalFiltered}
      initialStats={stats}
      setupError={setupError}
    />
  );
}
