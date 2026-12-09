import fs from "node:fs";
import path from "node:path";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { CreditCategoryId } from "./categories";
import { getDataDir, getUploadsDir } from "./storage";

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

type SqliteDbLike = {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): unknown;
  };
};

export function getPostgresUrl(): string | null {
  const direct =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING;
  if (direct && direct.trim()) {
    return direct.trim();
  }

  for (const [key, val] of Object.entries(process.env)) {
    if (
      val &&
      (key.endsWith("_DATABASE_URL") || key.endsWith("_POSTGRES_URL")) &&
      (val.startsWith("postgres://") || val.startsWith("postgresql://"))
    ) {
      return val.trim();
    }
  }
  return null;
}

let pgSql: NeonQueryFunction<false, false> | null = null;
let pgSchemaReady: Promise<void> | null = null;

async function getPg(): Promise<NeonQueryFunction<false, false>> {
  const connStr = getPostgresUrl();
  if (!connStr) {
    throw new Error("Missing DATABASE_URL or POSTGRES_URL");
  }

  if (!pgSql) {
    pgSql = neon(connStr);
  }

  if (!pgSchemaReady) {
    const sql = pgSql;
    pgSchemaReady = (async () => {
      await sql.query(`
        CREATE TABLE IF NOT EXISTS credits (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL DEFAULT '',
          category TEXT NOT NULL CHECK(category IN ('bank-to-truemoney', 'icloud-pawn', 'credit-exchange', 'product-sales')),
          amount_text TEXT NOT NULL DEFAULT '',
          note TEXT NOT NULL DEFAULT '',
          image_filename TEXT NOT NULL,
          image_mime TEXT NOT NULL,
          image_size INTEGER NOT NULL DEFAULT 0,
          is_pinned INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      await sql.query(`
        DO $$
        DECLARE
          c_name text;
        BEGIN
          FOR c_name IN
            SELECT conname
            FROM pg_constraint
            WHERE conrelid = 'credits'::regclass
              AND contype = 'c'
              AND pg_get_constraintdef(oid) LIKE '%category%'
              AND pg_get_constraintdef(oid) NOT LIKE '%product-sales%'
          LOOP
            EXECUTE format('ALTER TABLE credits DROP CONSTRAINT %I', c_name);
          END LOOP;
          IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conrelid = 'credits'::regclass
              AND contype = 'c'
              AND pg_get_constraintdef(oid) LIKE '%product-sales%'
          ) THEN
            ALTER TABLE credits
              ADD CONSTRAINT credits_category_check
              CHECK (category IN ('bank-to-truemoney', 'icloud-pawn', 'credit-exchange', 'product-sales'));
          END IF;
        END $$;
      `);
      await sql.query(`
        CREATE INDEX IF NOT EXISTS idx_credits_order
          ON credits (is_pinned DESC, created_at DESC);
      `);
      await sql.query(`
        CREATE INDEX IF NOT EXISTS idx_credits_category_order
          ON credits (category, is_pinned DESC, created_at DESC);
      `);
    })().catch((err) => {
      pgSchemaReady = null;
      throw err;
    });
  }

  await pgSchemaReady;
  return pgSql;
}

let sqliteInstance: SqliteDbLike | null = null;

function getSqliteDb(): SqliteDbLike {
  if (sqliteInstance) return sqliteInstance;

  if (process.env.VERCEL === "1") {
    throw new Error(
      "กรุณาเชื่อมต่อฐานข้อมูล Postgres (DATABASE_URL หรือ POSTGRES_URL) ใน Vercel Storage ก่อนใช้งาน"
    );
  }

  const dataDir = getDataDir();
  const uploadsDir = getUploadsDir();
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });

  // Lazy-load built-in node:sqlite only for local development/self-hosted Node 22+
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require("node:sqlite") as {
    DatabaseSync: new (path: string) => SqliteDbLike;
  };

  const dbPath = path.join(dataDir, "bunniies.db");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS credits (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK(category IN ('bank-to-truemoney', 'icloud-pawn', 'credit-exchange', 'product-sales')),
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

  const schemaRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'credits'")
    .get() as { sql?: string } | undefined;

  if (schemaRow?.sql && !schemaRow.sql.includes("product-sales")) {
    db.exec(`
      BEGIN TRANSACTION;
      CREATE TABLE credits_new (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL CHECK(category IN ('bank-to-truemoney', 'icloud-pawn', 'credit-exchange', 'product-sales')),
        amount_text TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        image_filename TEXT NOT NULL,
        image_mime TEXT NOT NULL,
        image_size INTEGER NOT NULL DEFAULT 0,
        is_pinned INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO credits_new (id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at)
      SELECT id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at FROM credits;
      DROP TABLE credits;
      ALTER TABLE credits_new RENAME TO credits;
      CREATE INDEX IF NOT EXISTS idx_credits_order ON credits (is_pinned DESC, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_credits_category_order ON credits (category, is_pinned DESC, created_at DESC);
      COMMIT;
    `);
  }

  sqliteInstance = db;
  return db;
}

export async function listCredits(options?: {
  category?: CreditCategoryId | "all";
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: CreditRecord[]; totalFiltered: number }> {
  const limit = Math.min(Math.max(options?.limit ?? 60, 1), 200);
  const offset = Math.max(options?.offset ?? 0, 0);
  const trimmedSearch = options?.search?.trim() || "";
  const hasCategory = Boolean(options?.category && options.category !== "all");

  if (getPostgresUrl()) {
    const sql = await getPg();
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (hasCategory && options?.category) {
      params.push(options.category);
      conditions.push(`category = $${params.length}`);
    }

    if (trimmedSearch) {
      params.push(`%${trimmedSearch}%`);
      const pIdx = params.length;
      conditions.push(`(title ILIKE $${pIdx} OR note ILIKE $${pIdx} OR amount_text ILIKE $${pIdx})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countRows = await sql.query(
      `SELECT COUNT(*)::int AS count FROM credits ${whereClause}`,
      params
    );
    const totalFiltered = Number((countRows[0] as { count?: number } | undefined)?.count ?? 0);

    const listParams = [...params, limit, offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const items = (await sql.query(
      `SELECT id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at
       FROM credits
       ${whereClause}
       ORDER BY is_pinned DESC, created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      listParams
    )) as CreditRecord[];

    return { items, totalFiltered };
  }

  const db = getSqliteDb();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (hasCategory && options?.category) {
    conditions.push("category = ?");
    params.push(options.category);
  }

  if (trimmedSearch) {
    const like = `%${trimmedSearch}%`;
    conditions.push("(title LIKE ? OR note LIKE ? OR amount_text LIKE ?)");
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const countRow = db
    .prepare(`SELECT COUNT(*) AS count FROM credits ${whereClause}`)
    .get(...params) as { count: number };

  const items = db
    .prepare(
      `SELECT id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at
       FROM credits
       ${whereClause}
       ORDER BY is_pinned DESC, created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as CreditRecord[];

  return {
    items,
    totalFiltered: countRow?.count ?? 0,
  };
}

export async function getCreditsVersion(): Promise<string> {
  if (getPostgresUrl()) {
    const sql = await getPg();
    const rows = (await sql.query(
      `SELECT COUNT(*)::int AS total, COALESCE(MAX(updated_at), '') AS latest FROM credits`
    )) as Array<{ total?: number; latest?: string }>;
    const row = rows[0];
    return `${Number(row?.total ?? 0)}:${row?.latest ?? ""}`;
  }

  const db = getSqliteDb();
  const row = db
    .prepare(`SELECT COUNT(*) AS total, COALESCE(MAX(updated_at), '') AS latest FROM credits`)
    .get() as { total?: number; latest?: string } | undefined;

  return `${Number(row?.total ?? 0)}:${row?.latest ?? ""}`;
}

export async function getCreditStats(): Promise<CreditStats> {
  const byCategory: Record<CreditCategoryId, number> = {
    "bank-to-truemoney": 0,
    "icloud-pawn": 0,
    "credit-exchange": 0,
    "product-sales": 0,
  };

  let rows: Array<{ category: CreditCategoryId; count: number }>;

  if (getPostgresUrl()) {
    const sql = await getPg();
    rows = (await sql.query(
      `SELECT category, COUNT(*)::int AS count FROM credits GROUP BY category`
    )) as Array<{ category: CreditCategoryId; count: number }>;
  } else {
    const db = getSqliteDb();
    rows = db
      .prepare(`SELECT category, COUNT(*) AS count FROM credits GROUP BY category`)
      .all() as Array<{ category: CreditCategoryId; count: number }>;
  }

  let total = 0;
  for (const row of rows) {
    if (row.category in byCategory) {
      const count = Number(row.count);
      byCategory[row.category] = count;
      total += count;
    }
  }

  return { total, byCategory };
}

export async function getCreditById(id: string): Promise<CreditRecord | null> {
  if (getPostgresUrl()) {
    const sql = await getPg();
    const rows = (await sql.query(
      `SELECT id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at
       FROM credits WHERE id = $1`,
      [id]
    )) as CreditRecord[];
    return rows[0] ?? null;
  }

  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at
       FROM credits WHERE id = ?`
    )
    .get(id) as CreditRecord | undefined;

  return row ?? null;
}

export async function insertCredit(record: CreditRecord): Promise<CreditRecord> {
  if (getPostgresUrl()) {
    const sql = await getPg();
    await sql.query(
      `INSERT INTO credits (
        id, title, category, amount_text, note, image_filename, image_mime, image_size, is_pinned, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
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
        record.updated_at,
      ]
    );
    return record;
  }

  const db = getSqliteDb();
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

export async function updateCredit(
  id: string,
  patch: Partial<
    Pick<
      CreditRecord,
      "title" | "category" | "amount_text" | "note" | "image_filename" | "image_mime" | "image_size" | "is_pinned"
    >
  >
): Promise<CreditRecord | null> {
  const existing = await getCreditById(id);
  if (!existing) return null;

  const updated: CreditRecord = {
    ...existing,
    ...patch,
    updated_at: new Date().toISOString(),
  };

  if (getPostgresUrl()) {
    const sql = await getPg();
    await sql.query(
      `UPDATE credits
       SET title = $1, category = $2, amount_text = $3, note = $4, image_filename = $5, image_mime = $6, image_size = $7, is_pinned = $8, updated_at = $9
       WHERE id = $10`,
      [
        updated.title,
        updated.category,
        updated.amount_text,
        updated.note,
        updated.image_filename,
        updated.image_mime,
        updated.image_size,
        updated.is_pinned,
        updated.updated_at,
        id,
      ]
    );
    return updated;
  }

  const db = getSqliteDb();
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

export async function deleteCreditById(id: string): Promise<CreditRecord | null> {
  const existing = await getCreditById(id);
  if (!existing) return null;

  if (getPostgresUrl()) {
    const sql = await getPg();
    await sql.query(`DELETE FROM credits WHERE id = $1`, [id]);
    return existing;
  }

  const db = getSqliteDb();
  db.prepare(`DELETE FROM credits WHERE id = ?`).run(id);
  return existing;
}
