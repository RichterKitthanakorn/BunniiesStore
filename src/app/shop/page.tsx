import React from "react";
import { getAuthenticatedOwner } from "@/lib/auth";
import {
  getProductStats,
  getProductsVersion,
  listProducts,
  parseProductImages,
} from "@/lib/db";
import { getImageUrl } from "@/lib/storage";
import { ShopClient } from "@/components/ShopClient";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const [owner, resolvedSearch] = await Promise.all([
    getAuthenticatedOwner(),
    searchParams,
  ]);

  let items: Awaited<ReturnType<typeof listProducts>>["items"] = [];
  let totalFiltered = 0;
  let initialVersion = "0:";
  let stats: Awaited<ReturnType<typeof getProductStats>> = {
    total: 0,
    available: 0,
    soldOut: 0,
  };

  try {
    const [listResult, statsResult, versionResult] = await Promise.all([
      listProducts({ status: "all", limit: 30, offset: 0 }),
      getProductStats(),
      getProductsVersion(),
    ]);
    items = listResult.items;
    totalFiltered = listResult.totalFiltered;
    stats = statsResult;
    initialVersion = versionResult;
  } catch (error) {
    console.error("Failed to load products on ShopPage:", error);
  }

  const serializedItems = items.map((item) => {
    const images = parseProductImages(item.images_json);
    return {
      id: item.id,
      name: item.name,
      price: Number(item.price),
      description: item.description,
      images,
      image_urls: images.map(getImageUrl),
      status: item.status,
      contact_info: item.contact_info,
      is_pinned: Boolean(item.is_pinned),
      created_at: item.created_at,
      updated_at: item.updated_at,
    };
  });

  return (
    <ShopClient
      initialItems={serializedItems}
      initialTotalFiltered={totalFiltered}
      initialStats={stats}
      initialVersion={initialVersion}
      initialProductId={resolvedSearch.product ?? null}
      isOwnerAuthenticated={Boolean(owner)}
    />
  );
}
