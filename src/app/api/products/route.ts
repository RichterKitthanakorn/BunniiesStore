import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedOwner } from "@/lib/auth";
import {
  getProductStats,
  getProductsVersion,
  insertProduct,
  listProducts,
  MAX_PRODUCT_IMAGES,
  type ProductRecord,
} from "@/lib/db";
import { serializeProduct } from "@/lib/serializers";
import {
  deleteUploadedImage,
  isValidStoredImageRef,
  saveUploadedImage,
} from "@/lib/storage";
import type { ProductStatus } from "@/types/product";

function isValidStatus(value: string): value is ProductStatus {
  return value === "available" || value === "sold_out";
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status") || "all";
    const search = searchParams.get("search") || "";
    const limitParam = Number(searchParams.get("limit") || "60");
    const offsetParam = Number(searchParams.get("offset") || "0");

    let status: ProductStatus | "all" = "all";
    if (statusParam !== "all") {
      if (!isValidStatus(statusParam)) {
        return NextResponse.json({ error: "สถานะสินค้าไม่ถูกต้อง" }, { status: 400 });
      }
      status = statusParam;
    }

    const limit = Number.isFinite(limitParam) ? limitParam : 60;
    const offset = Number.isFinite(offsetParam) ? offsetParam : 0;

    const [{ items, totalFiltered }, stats, version] = await Promise.all([
      listProducts({ status, search, limit, offset }),
      getProductStats(),
      getProductsVersion(),
    ]);

    return NextResponse.json({
      items: items.map(serializeProduct),
      totalFiltered,
      stats,
      version,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถดึงข้อมูลสินค้าได้";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์เข้าถึง เฉพาะเจ้าของร้านเท่านั้นที่เพิ่มสินค้าได้" },
      { status: 401 }
    );
  }

  const contentType = request.headers.get("content-type") || "";
  const newlySavedFiles: string[] = [];

  try {
    let name = "";
    let price = 0;
    let description = "";
    let status: ProductStatus = "available";
    let contactInfo = "";
    let isPinned = 0;
    let imageRefs: string[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      name = String(formData.get("name") || "").trim().slice(0, 150);
      price = Number(formData.get("price"));
      description = String(formData.get("description") || "").trim().slice(0, 3000);
      const statusRaw = String(formData.get("status") || "available").trim();
      if (!isValidStatus(statusRaw)) {
        return NextResponse.json({ error: "สถานะสินค้าไม่ถูกต้อง" }, { status: 400 });
      }
      status = statusRaw;
      contactInfo = String(formData.get("contact_info") || "").trim().slice(0, 250);
      const pinnedRaw = String(formData.get("is_pinned") || "").toLowerCase();
      isPinned = pinnedRaw === "true" || pinnedRaw === "1" ? 1 : 0;

      const files = formData
        .getAll("images")
        .filter((f): f is File => f instanceof File && f.size > 0);

      if (files.length === 0) {
        return NextResponse.json(
          { error: "กรุณาเลือกรูปสินค้าอย่างน้อย 1 รูป" },
          { status: 400 }
        );
      }
      if (files.length > MAX_PRODUCT_IMAGES) {
        return NextResponse.json(
          { error: `ใส่รูปสินค้าได้สูงสุด ${MAX_PRODUCT_IMAGES} รูป` },
          { status: 400 }
        );
      }

      for (const file of files) {
        const saved = await saveUploadedImage(file);
        newlySavedFiles.push(saved.filename);
      }
      imageRefs = newlySavedFiles;
    } else {
      const body = (await request.json()) as Record<string, unknown>;
      name = typeof body.name === "string" ? body.name.trim().slice(0, 150) : "";
      price = typeof body.price === "number" ? body.price : Number(body.price);
      description =
        typeof body.description === "string" ? body.description.trim().slice(0, 3000) : "";
      const statusRaw = typeof body.status === "string" ? body.status.trim() : "available";
      if (!isValidStatus(statusRaw)) {
        return NextResponse.json({ error: "สถานะสินค้าไม่ถูกต้อง" }, { status: 400 });
      }
      status = statusRaw;
      contactInfo =
        typeof body.contact_info === "string" ? body.contact_info.trim().slice(0, 250) : "";
      isPinned = body.is_pinned === true ? 1 : 0;

      if (!Array.isArray(body.images)) {
        return NextResponse.json(
          { error: "กรุณาเลือกรูปสินค้าอย่างน้อย 1 รูป" },
          { status: 400 }
        );
      }

      const rawRefs = body.images.filter((x): x is string => typeof x === "string" && x.length > 0);
      if (rawRefs.length === 0) {
        return NextResponse.json(
          { error: "กรุณาเลือกรูปสินค้าอย่างน้อย 1 รูป" },
          { status: 400 }
        );
      }
      if (rawRefs.length > MAX_PRODUCT_IMAGES) {
        return NextResponse.json(
          { error: `ใส่รูปสินค้าได้สูงสุด ${MAX_PRODUCT_IMAGES} รูป` },
          { status: 400 }
        );
      }
      if (!rawRefs.every(isValidStoredImageRef)) {
        return NextResponse.json({ error: "พบข้อมูลรูปภาพที่ไม่ถูกต้อง" }, { status: 400 });
      }
      imageRefs = rawRefs;
    }

    if (!name) {
      for (const f of newlySavedFiles) await deleteUploadedImage(f);
      return NextResponse.json({ error: "กรุณากรอกชื่อสินค้า" }, { status: 400 });
    }

    if (!Number.isFinite(price) || price < 0 || price > 100_000_000) {
      for (const f of newlySavedFiles) await deleteUploadedImage(f);
      return NextResponse.json({ error: "กรุณากรอกราคาสินค้าให้ถูกต้อง" }, { status: 400 });
    }

    const now = new Date().toISOString();
    const record: ProductRecord = {
      id: crypto.randomUUID(),
      name,
      price,
      description,
      images_json: JSON.stringify(imageRefs),
      status,
      contact_info: contactInfo,
      is_pinned: isPinned,
      created_at: now,
      updated_at: now,
    };

    await insertProduct(record);

    return NextResponse.json(
      {
        ok: true,
        item: serializeProduct(record),
      },
      { status: 201 }
    );
  } catch (error) {
    for (const f of newlySavedFiles) {
      await deleteUploadedImage(f);
    }
    const message = error instanceof Error ? error.message : "ไม่สามารถเพิ่มสินค้าได้";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
