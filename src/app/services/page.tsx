import React from "react";
import { getAuthenticatedOwner } from "@/lib/auth";
import { getProductStats } from "@/lib/db";
import { ServicesClient } from "@/components/ServicesClient";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const owner = await getAuthenticatedOwner();

  let productsCount = 0;
  try {
    const productStats = await getProductStats();
    productsCount = productStats.total;
  } catch (error) {
    console.error("Failed to load product stats on ServicesPage:", error);
  }

  return (
    <ServicesClient
      productsCount={productsCount}
      isOwnerAuthenticated={Boolean(owner)}
    />
  );
}
