import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// 소유 모듈: src/modules/account (AD-9). 관리자 행위 감사 기록.
export const adminAction = pgTable("admin_action", {
  id: uuid("id").primaryKey().defaultRandom(),
  adminEmail: text("admin_email").notNull(),
  action: text("action").notNull(),
  targetId: uuid("target_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();
