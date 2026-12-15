import type { PGlite } from "@electric-sql/pglite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { RoundList } from "@/app/round-list";
import type { Db } from "@/lib/db/types";
import { createRound, listPublicRounds } from "@/modules/schedule";
import { countRows, createTestDb, examIdByCode, resetData } from "./helpers/db";

const NOW = new Date("2026-12-15T05:00:00Z"); // 2026-12-15 14:00 KST
const CHECKED_AT = "2026-12-15T13:30"; // KST datetime-local → 04:30Z

let db: Db;
let client: PGlite;
let adspId: string;
let toeicId: string;

function validInput(overrides: Record<string, unknown> = {}) {
  return {
    examId: adspId,
    name: "제46회",
    registrationStart: "2027-01-19",
    registrationEnd: "2027-01-23",
    examDate: "2027-02-20",
    resultDate: "2027-03-13",
    sourceUrl: "https://www.dataq.or.kr/www/board/view.do",
    sourceCheckedAt: CHECKED_AT,
    sourcePublishedAt: "2026-12-10",
    ...overrides,
  };
}

async function roundRow(id: string) {
  const res = await client.query<Record<string, unknown>>(
    `SELECT status, registration_start::text, registration_end::text, exam_date::text, result_date::text,
            source_url, source_checked_at, source_published_at::text, reflected_at
       FROM exam_round WHERE id = $1`,
    [id],
  );
  return res.rows[0];
}

beforeAll(async () => {
  ({ db, client } = await createTestDb());
  adspId = await examIdByCode(client, "ADSP");
  toeicId = await examIdByCode(client, "TOEIC");
});

afterAll(async () => {
  await client.close();
});

beforeEach(async () => {
  await resetData(client);
});

describe("migrations (AD-3, AD-13)", () => {
  it("모든 테이블에 RLS가 켜져 있고 정책이 없다", async () => {
    const tables = await client.query<{ relname: string; relrowsecurity: boolean }>(
      `SELECT c.relname, c.relrowsecurity FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY c.relname`,
    );
    expect(tables.rows.map((r) => r.relname)).toEqual(["admin_action", "exam", "exam_round"]);
    expect(tables.rows.every((r) => r.relrowsecurity)).toBe(true);
    const policies = await client.query(`SELECT 1 FROM pg_policies WHERE schemaname = 'public'`);
    expect(policies.rows).toHaveLength(0);
  });

  it("anon 역할은 RLS로 exam_round 행을 보지 못한다", async () => {
    await createRound(validInput(), NOW, db);
    await client.exec(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      END $$;
      GRANT USAGE ON SCHEMA public TO anon;
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
    `);
    await client.exec("SET ROLE anon");
    try {
      const res = await client.query(`SELECT * FROM exam_round`);
      expect(res.rows).toHaveLength(0);
    } finally {
      await client.exec("RESET ROLE");
    }
    expect(await countRows(client, "exam_round")).toBe(1);
  });

  it("ADSP·TOEIC 시드", () => {
    expect(adspId).toBeTruthy();
    expect(toeicId).toBeTruthy();
  });

  it("날짜는 date, 시각은 timestamptz", async () => {
    const cols = await client.query<{ column_name: string; data_type: string }>(
      `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'exam_round'`,
    );
    const types = Object.fromEntries(cols.rows.map((c) => [c.column_name, c.data_type]));
    for (const c of ["registration_start", "registration_end", "exam_date", "result_date", "source_published_at"]) {
      expect(types[c]).toBe("date");
    }
    for (const c of ["source_checked_at", "reflected_at", "created_at"]) {
      expect(types[c]).toBe("timestamp with time zone");
    }
  });
});

describe("createRound", () => {
  it("E02-REQ-04: 날짜가 있는 관리자 입력은 published로 저장", async () => {
    const res = await createRound(validInput(), NOW, db);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.status).toBe("published");

    const row = await roundRow(res.data.id);
    expect(row).toMatchObject({
      status: "published",
      registration_start: "2027-01-19",
      registration_end: "2027-01-23",
      exam_date: "2027-02-20",
      result_date: "2027-03-13",
      source_url: "https://www.dataq.or.kr/www/board/view.do",
    });
    // INV-4: 확인 시각(KST 입력)이 UTC 시각으로 저장
    expect(new Date(row.source_checked_at as string).toISOString()).toBe("2026-12-15T04:30:00.000Z");
  });

  it("E02-REQ-15 (OKR-1): published면 reflected_at = 저장 시각(now)", async () => {
    const res = await createRound(validInput(), NOW, db);
    if (!res.ok) throw new Error(res.error.message);
    expect(res.data.reflectedAt?.toISOString()).toBe(NOW.toISOString());
    const row = await roundRow(res.data.id);
    expect(new Date(row.reflected_at as string).toISOString()).toBe(NOW.toISOString());
  });

  it("E02-REQ-04 / INV-5: 날짜 4개가 모두 비면 tbd, 날짜 없음, reflected_at 없음", async () => {
    const res = await createRound(
      validInput({ registrationStart: "", registrationEnd: "", examDate: "", resultDate: "" }),
      NOW,
      db,
    );
    if (!res.ok) throw new Error(res.error.message);
    expect(res.data.status).toBe("tbd");
    expect(res.data.reflectedAt).toBeNull();
    const row = await roundRow(res.data.id);
    expect(row).toMatchObject({
      status: "tbd",
      registration_start: null,
      registration_end: null,
      exam_date: null,
      result_date: null,
      reflected_at: null,
    });
  });

  it("일부 날짜만 있으면 published이고 빈 칸은 null로 남는다 (추정 날짜 저장 안 함)", async () => {
    const res = await createRound(validInput({ registrationStart: "", resultDate: "" }), NOW, db);
    if (!res.ok) throw new Error(res.error.message);
    expect(res.data.status).toBe("published");
    const row = await roundRow(res.data.id);
    expect(row.registration_start).toBeNull();
    expect(row.result_date).toBeNull();
  });

  it("S1-REQ-02 (OKR-1): 출처 게시일 저장, 빈 값이면 null", async () => {
    const withDate = await createRound(validInput(), NOW, db);
    if (!withDate.ok) throw new Error(withDate.error.message);
    expect((await roundRow(withDate.data.id)).source_published_at).toBe("2026-12-10");

    const blank = await createRound(validInput({ name: "제47회", sourcePublishedAt: "" }), NOW, db);
    if (!blank.ok) throw new Error(blank.error.message);
    expect((await roundRow(blank.data.id)).source_published_at).toBeNull();
  });

  it.each([
    ["빈 값", ""],
    ["공백", "   "],
    ["누락", undefined],
    ["URL 아님", "dataq.or.kr 공지"],
    ["http(s) 아님", "javascript:alert(1)"],
  ])("E02-REQ-05 / INV-4: sourceUrl %s → VALIDATION_FAILED, 저장 안 함", async (_label, sourceUrl) => {
    const res = await createRound(validInput({ sourceUrl }), NOW, db);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.code).toBe("VALIDATION_FAILED");
    expect(await countRows(client, "exam_round")).toBe(0);
  });

  it.each([
    ["빈 값", ""],
    ["누락", undefined],
    ["형식 오류", "어제"],
  ])("INV-4: 확인 시각 %s → VALIDATION_FAILED, 저장 안 함", async (_label, sourceCheckedAt) => {
    const res = await createRound(validInput({ sourceCheckedAt }), NOW, db);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.code).toBe("VALIDATION_FAILED");
    expect(await countRows(client, "exam_round")).toBe(0);
  });

  it("날짜 순서: 접수 마감 < 시작 → VALIDATION_FAILED, 저장 안 함", async () => {
    const res = await createRound(
      validInput({ registrationStart: "2027-01-23", registrationEnd: "2027-01-19" }),
      NOW,
      db,
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.code).toBe("VALIDATION_FAILED");
    expect(await countRows(client, "exam_round")).toBe(0);
  });

  it("존재하지 않는 날짜 → VALIDATION_FAILED", async () => {
    const res = await createRound(validInput({ examDate: "2027-02-30" }), NOW, db);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("VALIDATION_FAILED");
  });

  it("없는 시험 → EXAM_NOT_FOUND", async () => {
    const res = await createRound(validInput({ examId: "00000000-0000-4000-8000-000000000000" }), NOW, db);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("EXAM_NOT_FOUND");
    expect(await countRows(client, "exam_round")).toBe(0);
  });
});

describe("listPublicRounds + 일정 화면", () => {
  it("공개 정렬: 시험 코드, 시험일 오름차순(null은 뒤)", async () => {
    await createRound(validInput({ examId: toeicId, name: "TOEIC 1회", examDate: "2027-01-10" }), NOW, db);
    await createRound(
      validInput({ name: "ADSP 미정", registrationStart: "", registrationEnd: "", examDate: "", resultDate: "" }),
      NOW,
      db,
    );
    await createRound(validInput({ name: "ADSP 늦은", examDate: "2027-05-15", resultDate: "" }), NOW, db);
    await createRound(validInput({ name: "ADSP 이른" }), NOW, db);

    const rounds = await listPublicRounds(db);
    expect(rounds.map((r) => r.name)).toEqual(["ADSP 이른", "ADSP 늦은", "ADSP 미정", "TOEIC 1회"]);
  });

  it("E02-REQ-01, -17: 비로그인으로 시험명·회차명·4개 날짜 표시", async () => {
    await createRound(validInput(), NOW, db);
    const html = renderToStaticMarkup(createElement(RoundList, { rounds: await listPublicRounds(db) }));
    expect(html).toContain("ADsP (데이터분석 준전문가)");
    expect(html).toContain("제46회");
    for (const label of ["접수 시작", "접수 마감", "시험일", "발표일"]) expect(html).toContain(label);
    for (const d of ["2027-01-19", "2027-01-23", "2027-02-20", "2027-03-13"]) expect(html).toContain(d);
    expect(html).not.toContain("미정");
  });

  it("E02-REQ-02: 출처 링크와 KST 확인 시각 표시", async () => {
    await createRound(validInput(), NOW, db);
    const html = renderToStaticMarkup(createElement(RoundList, { rounds: await listPublicRounds(db) }));
    expect(html).toContain('href="https://www.dataq.or.kr/www/board/view.do"');
    expect(html).toContain("확인 2026-12-15 13:30 KST");
  });

  it('E02-REQ-03 / INV-5: 날짜가 null인 칸은 "미정"', async () => {
    await createRound(
      validInput({ registrationStart: "", registrationEnd: "", examDate: "", resultDate: "" }),
      NOW,
      db,
    );
    const html = renderToStaticMarkup(createElement(RoundList, { rounds: await listPublicRounds(db) }));
    expect(html.match(/미정/g)).toHaveLength(4);
  });

  it("회차가 없으면 빈 상태 문구", () => {
    const html = renderToStaticMarkup(createElement(RoundList, { rounds: [] }));
    expect(html).toContain("아직 등록된 회차가 없습니다.");
  });
});
