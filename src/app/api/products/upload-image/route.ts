import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedOwner } from "@/lib/auth";
import { getImageUrl, saveUploadedImage } from "@/lib/storage";

export async function POST(request: NextRequest) {
  const owner = await getAuthenticatedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์เข้าถึง เฉพาะเจ้าของร้านเท่านั้นที่อัปโหลดได้" },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "รูปแบบข้อมูลอัปโหลดไม่ถูกต้อง" }, { status: 400 });
  }

  const file = formData.get("image") ?? formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "กรุณาเลือกรูปภาพสินค้า" }, { status: 400 });
  }

  try {
    const saved = await saveUploadedImage(file);
    return NextResponse.json(
      {
        ok: true,
        filename: saved.filename,
        image_url: getImageUrl(saved.filename),
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
