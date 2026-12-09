import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedOwner } from "@/lib/auth";
import {
  deleteProductById,
  getProductById,
  MAX_PRODUCT_IMAGES,
  parseProductImages,
  updateProduct,
} from "@/lib/db";
import {
  deleteUploadedImage,
  isValidStoredImageRef,
} from "@/lib/storage";
import { serializeProduct } from "@/lib/serializers";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const product = await getProductById(id);
  if (!product) {
    return NextResponse.json({ error: "ไม่พบสินค้านี้" }, { status: 404 });
  }
  return NextResponse.json({ item: serializeProduct(product) });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์เข้าถึง เฉพาะเจ้าของร้านเท่านั้นที่แก้ไขสินค้าได้" },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const existing = await getProductById(id);
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบสินค้านี้" }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const patch: Parameters<typeof updateProduct>[1] = {};

  if (typeof body.name === "string") {
    const trimmed = body.name.trim().slice(0, 150);
    if (!trimmed) {
      return NextResponse.json({ error: "กรุณากรอกชื่อสินค้า" }, { status: 400 });
    }
    patch.name = trimmed;
  }

  if (body.price !== undefined) {
    const p = typeof body.price === "number" ? body.price : Number(body.price);
    if (!Number.isFinite(p) || p < 0 || p > 100_000_000) {
      return NextResponse.json({ error: "กรุณากรอกราคาสินค้าให้ถูกต้อง" }, { status: 400 });
    }
    patch.price = p;
  }

  if (typeof body.description === "string") {
    patch.description = body.description.trim().slice(0, 3000);
  }

  if (typeof body.status === "string") {
    if (body.status !== "available" && body.status !== "sold_out") {
      return NextResponse.json({ error: "สถานะสินค้าไม่ถูกต้อง" }, { status: 400 });
    }
    patch.status = body.status;
  }

  if (typeof body.contact_info === "string") {
    patch.contact_info = body.contact_info.trim().slice(0, 250);
  }

  if (typeof body.is_pinned === "boolean") {
    patch.is_pinned = body.is_pinned ? 1 : 0;
  }

  const oldImages = parseProductImages(existing.images_json);
  let removedImages: string[] = [];

  if (Array.isArray(body.images)) {
    const newImages = body.images.filter(
      (x): x is string => typeof x === "string" && x.length > 0
    );
    if (newImages.length === 0) {
      return NextResponse.json(
        { error: "สินค้าต้องมีรูปภาพอย่างน้อย 1 รูป" },
        { status: 400 }
      );
    }
    if (newImages.length > MAX_PRODUCT_IMAGES) {
      return NextResponse.json(
        { error: `ใส่รูปสินค้าได้สูงสุด ${MAX_PRODUCT_IMAGES} รูป` },
        { status: 400 }
      );
    }
    if (!newImages.every(isValidStoredImageRef)) {
      return NextResponse.json({ error: "พบข้อมูลรูปภาพที่ไม่ถูกต้อง" }, { status: 400 });
    }

    patch.images_json = JSON.stringify(newImages);
    const keepSet = new Set(newImages);
    removedImages = oldImages.filter((img) => !keepSet.has(img));
  }

  const updated = await updateProduct(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "ไม่พบสินค้านี้" }, { status: 404 });
  }

  for (const img of removedImages) {
    await deleteUploadedImage(img);
  }

  return NextResponse.json({
    ok: true,
    item: serializeProduct(updated),
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์เข้าถึง เฉพาะเจ้าของร้านเท่านั้นที่ลบสินค้าได้" },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const deleted = await deleteProductById(id);
  if (!deleted) {
    return NextResponse.json({ error: "ไม่พบสินค้านี้" }, { status: 404 });
  }

  const images = parseProductImages(deleted.images_json);
  for (const img of images) {
    await deleteUploadedImage(img);
  }

  return NextResponse.json({ ok: true });
}
