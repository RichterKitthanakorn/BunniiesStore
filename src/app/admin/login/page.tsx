import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedOwner } from "@/lib/auth";
import { AdminLoginForm } from "@/components/AdminLoginForm";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const owner = await getAuthenticatedOwner();
  if (owner) {
    redirect("/admin");
  }

  return <AdminLoginForm />;
}
