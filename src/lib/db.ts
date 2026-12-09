import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { CreditCategoryId } from "./categories";

export interface CreditRecord {
  id: string;
  title: string;
  category: CreditCategoryId;
  amount_text: string;
  note: string;
  image_filename: string;
  image_mime: string;
  image_size: number;
  is_pinned: number;
  created_at: string;
  updated_at: string;
}

export interface CreditStats {
  total: number;
  byCategory: Record<CreditCategoryId, number>;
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

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dataDir = getDataDir();
  const uploadsDir = getUploadsDir();
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });

  const dbPath = path.join(dataDir, "bunniies.db");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS credits (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK(category IN ('bank-to-truemoney', 'icloud-pawn', 'credit-exchange')),
      amount_text TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      image_filename TEXT NOT NULL,
      image_mime TEXT NOT NULL,
      image_size INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_credits_order
      ON credits (is_pinned DESC, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_credits_category_order
      ON credits (category, is_pinned DESC, created_at DESC);
  `);

  dbInstance = db;
  return db;
}

export function listCredits(options?: {
  category?: CreditCategoryId | "all";
  search?: string;
  limit?: number;
  offset?: number;
}): { items: CreditRecord[]; totalFiltered: number } {
  const db = getDb();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (options?.category && options.category !== "all") {
    conditions.push("category = ?");
    params.push(options.category);
  }

  const trimmedSearch = options?.search?.trim();
  if (trimmedSearch) {
    const like = `%${trimmedSearch}%`;
    conditions.push("(title LIKE ? OR note LIKE ? OR amount_text LIKE ?)");
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const countRow = db
    .prepare(`SELECT COUNT(*) AS count FROM credits ${whereClause}`)
    .get(...params) as { count: number };

  const limit = Math.min(Math.max(options?.limit ?? 60, 1), 200);
  const offset = Math.max(options?.offset ?? 0, 0);

  const items = db
    .prepare(
      `SELECT id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at
       FROM credits
       ${whereClause}
       ORDER BY is_pinned DESC, created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as unknown as CreditRecord[];

  return {
    items,
    totalFiltered: countRow?.count ?? 0,
  };
}

export function getCreditStats(): CreditStats {
  const db = getDb();
  const rows = db
    .prepare(`SELECT category, COUNT(*) AS count FROM credits GROUP BY category`)
    .all() as Array<{ category: CreditCategoryId; count: number }>;

  const byCategory: Record<CreditCategoryId, number> = {
    "bank-to-truemoney": 0,
    "icloud-pawn": 0,
    "credit-exchange": 0,
  };

  let total = 0;
  for (const row of rows) {
    if (row.category in byCategory) {
      byCategory[row.category] = row.count;
      total += row.count;
    }
  }

  return { total, byCategory };
}

export function getCreditById(id: string): CreditRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at
       FROM credits WHERE id = ?`
    )
    .get(id) as CreditRecord | undefined;

  return row ?? null;
}

export function insertCredit(record: CreditRecord): CreditRecord {
  const db = getDb();
  db.prepare(
    `INSERT INTO credits (
      id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.title,
    record.category,
    record.amount_text,
    record.note,
    record.image_filename,
    record.image_mime,
    record.image_size,
    record.is_pinned,
    record.created_at,
    record.updated_at
  );
  return record;
}

export function updateCredit(
  id: string,
  patch: Partial<
    Pick<
      CreditRecord,
      "title" | "category" | "amount_text" | "note" | "image_filename" | "image_mime" | "image_size" | "is_pinned"
    >
  >
): CreditRecord | null {
  const existing = getCreditById(id);
  if (!existing) return null;

  const updated: CreditRecord = {
    ...existing,
    ...patch,
    updated_at: new Date().toISOString(),
  };

  const db = getDb();
  db.prepare(
    `UPDATE credits
     SET title = ?, category = ?, amount_text = ?, note = ?, image_filename = ?, image_mime = ?, image_size = ?, is_pinned = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    updated.title,
    updated.category,
    updated.amount_text,
    updated.note,
    updated.image_filename,
    updated.image_mime,
    updated.image_size,
    updated.is_pinned,
    updated.updated_at,
    id
  );

  return updated;
}

export function deleteCreditById(id: string): CreditRecord | null {
  const existing = getCreditById(id);
  if (!existing) return null;

  const db = getDb();
  db.prepare(`DELETE FROM credits WHERE id = ?`).run(id);
  return existing;
}
