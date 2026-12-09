import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedOwner } from "@/lib/auth";
import { isValidCategory, type CreditCategoryId } from "@/lib/categories";
import {
  getCreditStats,
  getCreditsVersion,
  insertCredit,
  listCredits,
  type CreditRecord,
} from "@/lib/db";
import { deleteUploadedImage, getImageUrl, saveUploadedImage } from "@/lib/storage";

function serializeCredit(record: CreditRecord) {
  return {
    ...record,
    is_pinned: Boolean(record.is_pinned),
    image_url: getImageUrl(record.image_filename),
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryParam = searchParams.get("category") || "all";
    const search = searchParams.get("search") || "";
    const limitParam = Number(searchParams.get("limit") || "60");
    const offsetParam = Number(searchParams.get("offset") || "0");

    let category: CreditCategoryId | "all" = "all";
    if (categoryParam !== "all") {
      if (!isValidCategory(categoryParam)) {
        return NextResponse.json({ error: "หมวดหมู่ไม่ถูกต้อง" }, { status: 400 });
      }
      category = categoryParam;
    }

    const limit = Number.isFinite(limitParam) ? limitParam : 60;
    const offset = Number.isFinite(offsetParam) ? offsetParam : 0;

    const [{ items, totalFiltered }, stats, version] = await Promise.all([
      listCredits({ category, search, limit, offset }),
      getCreditStats(),
      getCreditsVersion(),
    ]);

    return NextResponse.json({
      items: items.map(serializeCredit),
      totalFiltered,
      stats,
      version,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถดึงข้อมูลเครดิตได้";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์เข้าถึง เฉพาะเจ้าของร้านเท่านั้นที่เพิ่มข้อมูลได้" },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "รูปแบบข้อมูลอัปโหลดไม่ถูกต้อง" }, { status: 400 });
  }

  const categoryRaw = String(formData.get("category") || "").trim();
  if (!isValidCategory(categoryRaw)) {
    return NextResponse.json(
      { error: "กรุณาเลือกหมวดหมู่เครดิตให้ถูกต้อง" },
      { status: 400 }
    );
  }

  const title = String(formData.get("title") || "").trim().slice(0, 120);
  const amountText = String(formData.get("amount_text") || "").trim().slice(0, 60);
  const note = String(formData.get("note") || "").trim().slice(0, 500);
  const isPinnedRaw = String(formData.get("is_pinned") || "").toLowerCase();
  const isPinned = isPinnedRaw === "true" || isPinnedRaw === "1" ? 1 : 0;

  const files: File[] = [];
  for (const entry of formData.getAll("images")) {
    if (entry instanceof File && entry.size > 0) {
      files.push(entry);
    }
  }
  const singleImage = formData.get("image");
  if (singleImage instanceof File && singleImage.size > 0) {
    files.push(singleImage);
  }

  if (files.length === 0) {
    return NextResponse.json(
      { error: "กรุณาเลือกรูปภาพอย่างน้อย 1 รูป" },
      { status: 400 }
    );
  }

  if (files.length > 20) {
    return NextResponse.json(
      { error: "อัปโหลดได้สูงสุดครั้งละ 20 รูป" },
      { status: 400 }
    );
  }

  const savedFilenames: string[] = [];
  const createdRecords: CreditRecord[] = [];

  try {
    const baseTime = Date.now();
    for (let i = 0; i < files.length; i++) {
      const saved = await saveUploadedImage(files[i]);
      savedFilenames.push(saved.filename);

      const timestamp = new Date(baseTime + i).toISOString();
      const record: CreditRecord = {
        id: crypto.randomUUID(),
        title,
        category: categoryRaw,
        amount_text: amountText,
        note,
        image_filename: saved.filename,
        image_mime: saved.mime,
        image_size: saved.size,
        is_pinned: isPinned,
        created_at: timestamp,
        updated_at: timestamp,
      };
      await insertCredit(record);
      createdRecords.push(record);
    }

    return NextResponse.json(
      {
        ok: true,
        count: createdRecords.length,
        items: createdRecords.map(serializeCredit),
      },
      { status: 201 }
    );
  } catch (error) {
    for (const fname of savedFilenames) {
      await deleteUploadedImage(fname);
    }
    const message = error instanceof Error ? error.message : "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
