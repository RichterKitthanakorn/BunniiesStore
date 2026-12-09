import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getUploadsDir } from "./db";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_SIGNATURES: Array<{
  mime: string;
  ext: string;
  check: (buf: Buffer) => boolean;
}> = [
  {
    mime: "image/jpeg",
    ext: "jpg",
    check: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  {
    mime: "image/png",
    ext: "png",
    check: (buf) =>
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a,
  },
  {
    mime: "image/webp",
    ext: "webp",
    check: (buf) =>
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP",
  },
  {
    mime: "image/gif",
    ext: "gif",
    check: (buf) =>
      buf.length >= 6 &&
      (buf.subarray(0, 6).toString("ascii") === "GIF87a" ||
        buf.subarray(0, 6).toString("ascii") === "GIF89a"),
  },
];

export interface SavedImageInfo {
  filename: string;
  mime: string;
  size: number;
}

export function detectImageType(buffer: Buffer): { mime: string; ext: string } | null {
  for (const sig of ALLOWED_SIGNATURES) {
    if (sig.check(buffer)) {
      return { mime: sig.mime, ext: sig.ext };
    }
  }
  return null;
}

export async function saveUploadedImage(file: File): Promise<SavedImageInfo> {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("กรุณาเลือกไฟล์รูปภาพที่ต้องการอัปโหลด");
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("ขนาดรูปภาพต้องไม่เกิน 10 MB");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const detected = detectImageType(buffer);
  if (!detected) {
    throw new Error("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP หรือ GIF เท่านั้น");
  }

  const uploadsDir = getUploadsDir();
  fs.mkdirSync(uploadsDir, { recursive: true });

  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const fullPath = path.join(uploadsDir, filename);
  fs.writeFileSync(fullPath, buffer);

  return {
    filename,
    mime: detected.mime,
    size: buffer.length,
  };
}

export function resolveSafeUploadPath(filename: string): string | null {
  // Only allow UUID-like safe filenames with allowed image extensions
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/i.test(filename)) {
    return null;
  }
  const uploadsDir = path.resolve(getUploadsDir());
  const target = path.resolve(uploadsDir, filename);
  if (!target.startsWith(uploadsDir + path.sep)) {
    return null;
  }
  return target;
}

export function deleteUploadedImage(filename: string): void {
  const fullPath = resolveSafeUploadPath(filename);
  if (!fullPath) return;
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Best-effort cleanup
  }
}

export function getMimeFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    default:
      return "application/octet-stream";
  }
}
