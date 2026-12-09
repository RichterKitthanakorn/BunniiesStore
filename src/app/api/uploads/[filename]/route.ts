import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getMimeFromFilename, resolveSafeUploadPath } from "@/lib/storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const fullPath = resolveSafeUploadPath(filename);

  if (!fullPath || !fs.existsSync(fullPath)) {
    return NextResponse.json({ error: "ไม่พบรูปภาพ" }, { status: 404 });
  }

  const buffer = fs.readFileSync(fullPath);
  const mime = getMimeFromFilename(filename);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(buffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
