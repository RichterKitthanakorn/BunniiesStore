import React from "react";
import { getAuthenticatedOwner } from "@/lib/auth";
import { getCreditStats, listCredits } from "@/lib/db";
import { StorefrontClient } from "@/components/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ items, totalFiltered }, stats, owner] = await Promise.all([
    Promise.resolve(listCredits({ category: "all", limit: 30, offset: 0 })),
    Promise.resolve(getCreditStats()),
    getAuthenticatedOwner(),
  ]);

  const serializedItems = items.map((item) => ({
    ...item,
    is_pinned: Boolean(item.is_pinned),
    image_url: `/api/uploads/${item.image_filename}`,
  }));

  return (
    <StorefrontClient
      initialItems={serializedItems}
      initialTotalFiltered={totalFiltered}
      initialStats={stats}
      isOwnerAuthenticated={Boolean(owner)}
    />
  );
}
