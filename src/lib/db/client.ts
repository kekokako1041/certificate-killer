import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";
import type { Db } from "./types";

// AD-3: 모든 DB 읽기·쓰기는 서버의 Drizzle을 거친다.
// DATABASE_URL은 Supabase Transaction pooler(postgres 역할)라 RLS를 우회한다.

const globalForDb = globalThis as unknown as { __certKillerDb?: Db };

/** 첫 호출 때 연결을 만든다. 빌드 시점에는 DATABASE_URL이 없어도 된다. */
export function getDb(): Db {
  if (globalForDb.__certKillerDb) return globalForDb.__certKillerDb;

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  // prepare: false — Supabase Transaction pooler는 prepared statement를 지원하지 않는다.
  const sqlClient = postgres(url, { prepare: false, max: 3 });
  const db = drizzle(sqlClient, { schema });
  globalForDb.__certKillerDb = db;
  return db;
}
