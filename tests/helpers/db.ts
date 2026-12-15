import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/db/schema";
import type { Db } from "@/lib/db/types";

/** 메모리 PGlite에 저장소의 실제 마이그레이션(drizzle/)을 적용한 DB. Docker 불필요. */
export async function createTestDb(): Promise<{ db: Db; client: PGlite }> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  return { db: db as unknown as Db, client };
}

export async function resetData(client: PGlite): Promise<void> {
  await client.exec('TRUNCATE "admin_action", "exam_round";');
}

export async function examIdByCode(client: PGlite, code: string): Promise<string> {
  const res = await client.query<{ id: string }>('SELECT id FROM "exam" WHERE code = $1', [code]);
  if (!res.rows[0]) throw new Error(`exam ${code} not seeded`);
  return res.rows[0].id;
}

export async function countRows(client: PGlite, table: "exam_round" | "admin_action"): Promise<number> {
  const res = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM "${table}"`);
  return res.rows[0].n;
}
