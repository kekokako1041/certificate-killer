import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { exam, examRound } from "@/db/schema";
import { getDb } from "@/lib/db/client";
import type { Db } from "@/lib/db/types";
import { fail, ok, type Result } from "@/lib/result";
import { formatIssues, roundInputSchema } from "./round-input";

// AD-9: `exam`, `exam_round`는 이 모듈만 읽고 쓴다. 화면은 이 파일의 함수만 부른다.

export type RoundStatus = "tbd" | "published";

export type PublicRound = {
  id: string;
  examCode: string;
  examName: string;
  name: string;
  status: RoundStatus;
  registrationStart: string | null;
  registrationEnd: string | null;
  examDate: string | null;
  resultDate: string | null;
  sourceUrl: string;
  sourceCheckedAt: Date;
};

export type ExamOption = { id: string; code: string; name: string };

export type CreatedRound = {
  id: string;
  status: RoundStatus;
  reflectedAt: Date | null;
};

/** 일정 화면에 보일 회차 목록. 정렬: 시험 코드, 시험일 오름차순(null은 뒤). */
export async function listPublicRounds(db: Db = getDb()): Promise<PublicRound[]> {
  return db
    .select({
      id: examRound.id,
      examCode: exam.code,
      examName: exam.name,
      name: examRound.name,
      status: examRound.status,
      registrationStart: examRound.registrationStart,
      registrationEnd: examRound.registrationEnd,
      examDate: examRound.examDate,
      resultDate: examRound.resultDate,
      sourceUrl: examRound.sourceUrl,
      sourceCheckedAt: examRound.sourceCheckedAt,
    })
    .from(examRound)
    .innerJoin(exam, eq(exam.id, examRound.examId))
    .orderBy(asc(exam.code), sql`${examRound.examDate} ASC NULLS LAST`, asc(examRound.createdAt));
}

/** 관리자 입력 폼의 시험 선택지. */
export async function listExams(db: Db = getDb()): Promise<ExamOption[]> {
  return db.select({ id: exam.id, code: exam.code, name: exam.name }).from(exam).orderBy(asc(exam.code));
}

/** 회차 상태 결정: 날짜 4개가 모두 비면 `tbd`, 하나라도 있으면 `published` (INV-5). */
export function decideStatus(dates: {
  registrationStart: string | null;
  registrationEnd: string | null;
  examDate: string | null;
  resultDate: string | null;
}): RoundStatus {
  const { registrationStart, registrationEnd, examDate, resultDate } = dates;
  return registrationStart || registrationEnd || examDate || resultDate ? "published" : "tbd";
}

/**
 * 새 회차를 저장한다. 입력은 신뢰하지 않고 여기서 Zod로 검증한다.
 * - 출처 URL·확인 시각이 없으면 저장하지 않는다 (INV-4, E02-REQ-05).
 * - `published`일 때만 `reflected_at = now` (E02-REQ-15).
 */
export async function createRound(input: unknown, now: Date, db: Db = getDb()): Promise<Result<CreatedRound>> {
  const parsed = roundInputSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION_FAILED", formatIssues(parsed.error));
  const v = parsed.data;

  const [found] = await db.select({ id: exam.id }).from(exam).where(eq(exam.id, v.examId)).limit(1);
  if (!found) return fail("EXAM_NOT_FOUND", "선택한 시험이 없습니다.");

  const status = decideStatus(v);
  const reflectedAt = status === "published" ? now : null;

  const [row] = await db
    .insert(examRound)
    .values({
      examId: v.examId,
      name: v.name,
      status,
      registrationStart: v.registrationStart,
      registrationEnd: v.registrationEnd,
      examDate: v.examDate,
      resultDate: v.resultDate,
      sourceUrl: v.sourceUrl,
      sourceCheckedAt: v.sourceCheckedAt,
      sourcePublishedAt: v.sourcePublishedAt,
      reflectedAt,
    })
    .returning({ id: examRound.id, status: examRound.status, reflectedAt: examRound.reflectedAt });

  return ok(row);
}
