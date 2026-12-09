import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedOwner } from "@/lib/auth";
import { getCreditStats, listCredits } from "@/lib/db";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    redirect("/admin/login");
  }

  const [{ items, totalFiltered }, stats] = await Promise.all([
    Promise.resolve(listCredits({ category: "all", limit: 60, offset: 0 })),
    Promise.resolve(getCreditStats()),
  ]);

  const serializedItems = items.map((item) => ({
    ...item,
    is_pinned: Boolean(item.is_pinned),
    image_url: `/api/uploads/${item.image_filename}`,
  }));

  return (
    <AdminDashboard
      ownerUsername={owner.sub}
      initialItems={serializedItems}
      initialTotalFiltered={totalFiltered}
      initialStats={stats}
    />
  );
}
