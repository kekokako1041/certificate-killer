import { sql } from "drizzle-orm";
import { check, date, index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// 소유 모듈: src/modules/schedule (AD-9). 다른 코드는 이 테이블을 직접 읽고 쓰지 않는다.

/** 회차 상태. 이후 상태(registration_open 등)는 2.2가 추가한다. */
export const roundStatus = pgEnum("round_status", ["tbd", "published"]);

export const exam = pgTable("exam", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const examRound = pgTable(
  "exam_round",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exam.id),
    name: text("name").notNull(),
    status: roundStatus("status").notNull(),
    // AD-13: 달력 날짜는 한국 날짜 그대로 `date`. 공식 날짜가 없으면 null(INV-5).
    registrationStart: date("registration_start"),
    registrationEnd: date("registration_end"),
    examDate: date("exam_date"),
    resultDate: date("result_date"),
    // INV-4: 출처 URL과 확인 시각은 필수.
    sourceUrl: text("source_url").notNull(),
    sourceCheckedAt: timestamp("source_checked_at", { withTimezone: true }).notNull(),
    // S1-REQ-02 (OKR-1): 출처 게시일. 알 수 없으면 null.
    sourcePublishedAt: date("source_published_at"),
    // E02-REQ-15 (OKR-1): 앱에 공개된 시각. published일 때만 값이 있다.
    reflectedAt: timestamp("reflected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("exam_round_exam_id_idx").on(t.examId),
    check("exam_round_source_url_not_blank", sql`length(btrim(${t.sourceUrl})) > 0`),
    check(
      "exam_round_tbd_has_no_dates",
      sql`${t.status} <> 'tbd' OR (${t.registrationStart} IS NULL AND ${t.registrationEnd} IS NULL AND ${t.examDate} IS NULL AND ${t.resultDate} IS NULL)`,
    ),
    check(
      "exam_round_registration_order",
      sql`${t.registrationStart} IS NULL OR ${t.registrationEnd} IS NULL OR ${t.registrationEnd} >= ${t.registrationStart}`,
    ),
  ],
).enableRLS();
