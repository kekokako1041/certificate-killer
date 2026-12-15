import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "@/db/schema";

/** postgres-js(운영)와 PGlite(테스트) 드라이버가 공유하는 Drizzle DB 타입. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
