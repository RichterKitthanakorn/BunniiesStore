import { NextResponse } from "next/server";
import { getAuthenticatedOwner } from "@/lib/auth";

export async function GET() {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
  return NextResponse.json({
    authenticated: true,
    owner: { username: owner.sub },
  });
}
