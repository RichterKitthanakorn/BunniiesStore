import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedOwner } from "@/lib/auth";
import { isValidCategory } from "@/lib/categories";
import { deleteCreditById, getCreditById, updateCredit } from "@/lib/db";
import { deleteUploadedImage, getImageUrl, saveUploadedImage } from "@/lib/storage";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์เข้าถึง เฉพาะเจ้าของร้านเท่านั้นที่แก้ไขข้อมูลได้" },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const existing = await getCreditById(id);
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการเครดิตนี้" }, { status: 404 });
  }

  const contentType = request.headers.get("content-type") || "";
  const patch: Parameters<typeof updateCredit>[1] = {};
  let newFilename: string | null = null;

  try {
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      if (formData.has("category")) {
        const cat = String(formData.get("category") || "").trim();
        if (!isValidCategory(cat)) {
          return NextResponse.json({ error: "หมวดหมู่ไม่ถูกต้อง" }, { status: 400 });
        }
        patch.category = cat;
      }
      if (formData.has("title")) {
        patch.title = String(formData.get("title") || "").trim().slice(0, 120);
      }
      if (formData.has("amount_text")) {
        patch.amount_text = String(formData.get("amount_text") || "").trim().slice(0, 60);
      }
      if (formData.has("note")) {
        patch.note = String(formData.get("note") || "").trim().slice(0, 500);
      }
      if (formData.has("is_pinned")) {
        const raw = String(formData.get("is_pinned") || "").toLowerCase();
        patch.is_pinned = raw === "true" || raw === "1" ? 1 : 0;
      }
      const imageFile = formData.get("image");
      if (imageFile instanceof File && imageFile.size > 0) {
        const saved = await saveUploadedImage(imageFile);
        newFilename = saved.filename;
        patch.image_filename = saved.filename;
        patch.image_mime = saved.mime;
        patch.image_size = saved.size;
      }
    } else {
      const body = (await request.json()) as Record<string, unknown>;
      if (typeof body.category === "string") {
        if (!isValidCategory(body.category)) {
          return NextResponse.json({ error: "หมวดหมู่ไม่ถูกต้อง" }, { status: 400 });
        }
        patch.category = body.category;
      }
      if (typeof body.title === "string") {
        patch.title = body.title.trim().slice(0, 120);
      }
      if (typeof body.amount_text === "string") {
        patch.amount_text = body.amount_text.trim().slice(0, 60);
      }
      if (typeof body.note === "string") {
        patch.note = body.note.trim().slice(0, 500);
      }
      if (typeof body.is_pinned === "boolean") {
        patch.is_pinned = body.is_pinned ? 1 : 0;
      }
    }

    const updated = await updateCredit(id, patch);
    if (!updated) {
      if (newFilename) await deleteUploadedImage(newFilename);
      return NextResponse.json({ error: "ไม่พบรายการเครดิตนี้" }, { status: 404 });
    }

    if (newFilename && existing.image_filename !== newFilename) {
      await deleteUploadedImage(existing.image_filename);
    }

    return NextResponse.json({
      ok: true,
      item: {
        ...updated,
        is_pinned: Boolean(updated.is_pinned),
        image_url: getImageUrl(updated.image_filename),
      },
    });
  } catch (error) {
    if (newFilename) await deleteUploadedImage(newFilename);
    const message = error instanceof Error ? error.message : "ไม่สามารถแก้ไขรายการได้";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์เข้าถึง เฉพาะเจ้าของร้านเท่านั้นที่ลบข้อมูลได้" },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const deleted = await deleteCreditById(id);
  if (!deleted) {
    return NextResponse.json({ error: "ไม่พบรายการเครดิตนี้" }, { status: 404 });
  }

  await deleteUploadedImage(deleted.image_filename);
  return NextResponse.json({ ok: true });
}
