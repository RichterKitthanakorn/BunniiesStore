import React from "react";
import { getAuthenticatedOwner } from "@/lib/auth";
import { getCreditStats, getCreditsVersion, getProductStats, listCredits } from "@/lib/db";
import { getImageUrl } from "@/lib/storage";
import { StorefrontClient } from "@/components/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const owner = await getAuthenticatedOwner();

  let items: Awaited<ReturnType<typeof listCredits>>["items"] = [];
  let totalFiltered = 0;
  let initialVersion = "0:";
  let productsCount = 0;
  let stats: Awaited<ReturnType<typeof getCreditStats>> = {
    total: 0,
    byCategory: {
      "bank-to-truemoney": 0,
      "icloud-pawn": 0,
      "credit-exchange": 0,
      "product-sales": 0,
    },
  };

  try {
    const [listResult, statsResult, versionResult, productStats] = await Promise.all([
      listCredits({ category: "all", limit: 30, offset: 0 }),
      getCreditStats(),
      getCreditsVersion(),
      getProductStats(),
    ]);
    items = listResult.items;
    totalFiltered = listResult.totalFiltered;
    stats = statsResult;
    initialVersion = versionResult;
    productsCount = productStats.total;
  } catch (error) {
    console.error("Failed to load credits on HomePage:", error);
  }

  const serializedItems = items.map((item) => ({
    ...item,
    is_pinned: Boolean(item.is_pinned),
    image_url: getImageUrl(item.image_filename),
  }));

  return (
    <StorefrontClient
      initialItems={serializedItems}
      initialTotalFiltered={totalFiltered}
      initialStats={stats}
      initialVersion={initialVersion}
      productsCount={productsCount}
      isOwnerAuthenticated={Boolean(owner)}
    />
  );
}
