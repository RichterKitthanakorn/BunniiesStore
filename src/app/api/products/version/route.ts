import { NextResponse } from "next/server";
import { getProductsVersion } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const version = await getProductsVersion();
    return NextResponse.json(
      { version },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถตรวจสอบสถานะสินค้าได้";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
