import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { del, put } from "@vercel/blob";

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

export function getDataDir(): string {
  const configured = process.env.DATA_DIR || "./data";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

export function getUploadsDir(): string {
  return path.join(getDataDir(), "uploads");
}

export function getBlobToken(): string | null {
  const direct = process.env.BLOB_READ_WRITE_TOKEN;
  if (direct && direct.trim()) {
    return direct.trim();
  }

  for (const [key, val] of Object.entries(process.env)) {
    if (val && key.endsWith("_READ_WRITE_TOKEN") && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

export function isBlobStorageEnabled(): boolean {
  return Boolean(getBlobToken());
}

export function getImageUrl(filenameOrUrl: string): string {
  if (filenameOrUrl.startsWith("http://") || filenameOrUrl.startsWith("https://")) {
    return filenameOrUrl;
  }
  return `/api/uploads/${filenameOrUrl}`;
}

export function isValidStoredImageRef(ref: string): boolean {
  if (!ref || typeof ref !== "string") return false;
  if (ref.startsWith("https://")) {
    try {
      const parsed = new URL(ref);
      return parsed.hostname.endsWith(".blob.vercel-storage.com");
    } catch {
      return false;
    }
  }
  const safePath = resolveSafeUploadPath(ref);
  return Boolean(safePath && fs.existsSync(safePath));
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

  const uniqueName = `${crypto.randomUUID()}.${detected.ext}`;

  const blobToken = getBlobToken();
  if (blobToken) {
    const blob = await put(`credits/${uniqueName}`, buffer, {
      access: "public",
      contentType: detected.mime,
      addRandomSuffix: false,
      token: blobToken,
    });
    return {
      filename: blob.url,
      mime: detected.mime,
      size: buffer.length,
    };
  }

  if (process.env.VERCEL === "1") {
    throw new Error(
      "กรุณาเชื่อมต่อ Vercel Blob (BLOB_READ_WRITE_TOKEN) ในโปรเจกต์ Vercel ก่อนอัปโหลดรูปภาพ"
    );
  }

  const uploadsDir = getUploadsDir();
  fs.mkdirSync(uploadsDir, { recursive: true });
  const fullPath = path.join(uploadsDir, uniqueName);
  fs.writeFileSync(fullPath, buffer);

  return {
    filename: uniqueName,
    mime: detected.mime,
    size: buffer.length,
  };
}

export function resolveSafeUploadPath(filename: string): string | null {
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

export async function deleteUploadedImage(filenameOrUrl: string): Promise<void> {
  if (filenameOrUrl.startsWith("http://") || filenameOrUrl.startsWith("https://")) {
    const blobToken = getBlobToken();
    if (!blobToken) return;
    try {
      await del(filenameOrUrl, { token: blobToken });
    } catch {
      // Best-effort cleanup
    }
    return;
  }

  const fullPath = resolveSafeUploadPath(filenameOrUrl);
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
