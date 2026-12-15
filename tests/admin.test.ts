import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/lib/db/types";
import { countRows, createTestDb, examIdByCode, resetData } from "./helpers/db";

// 세션: Supabase getClaims 결과를 테스트마다 바꾼다.
const session = vi.hoisted(() => ({ claims: null as null | { sub: string; email: string; app_metadata?: { provider?: string } } }));
const testDb = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () =>
        session.claims ? { data: { claims: session.claims }, error: null } : { data: null, error: null },
      signOut: async () => ({ error: null }),
    },
  }),
}));

vi.mock("@/lib/db/client", () => ({
  getDb: () => testDb.db,
}));

const { createRoundAction } = await import("@/app/admin/actions");
const { AdminPanel } = await import("@/app/admin/admin-panel");

let client: PGlite;
let adspId: string;

function form(overrides: Record<string, string> = {}): FormData {
  const fd = new FormData();
  const values: Record<string, string> = {
    examId: adspId,
    name: "제46회",
    registrationStart: "2027-01-19",
    registrationEnd: "2027-01-23",
    examDate: "2027-02-20",
    resultDate: "2027-03-13",
    sourceUrl: "https://www.dataq.or.kr/notice",
    sourceCheckedAt: "2026-12-15T13:30",
    sourcePublishedAt: "",
    ...overrides,
  };
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

beforeAll(async () => {
  const created = await createTestDb();
  client = created.client;
  testDb.db = created.db as Db;
  adspId = await examIdByCode(client, "ADSP");
});

afterAll(async () => {
  await client.close();
});

beforeEach(async () => {
  await resetData(client);
  session.claims = null;
  vi.stubEnv("ADMIN_EMAILS", "admin@example.com");
});

describe("E02-REQ-06: 관리자 전용", () => {
  it("세션 없음 → Action FORBIDDEN, DB 변화 없음", async () => {
    const res = await createRoundAction(null, form());
    expect(res).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(await countRows(client, "exam_round")).toBe(0);
    expect(await countRows(client, "admin_action")).toBe(0);
  });

  it("허용 목록 밖 이메일 → Action FORBIDDEN, DB 변화 없음", async () => {
    session.claims = { sub: "u-1", email: "intruder@example.com", app_metadata: { provider: "google" } };
    const res = await createRoundAction(null, form());
    expect(res).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(await countRows(client, "exam_round")).toBe(0);
    expect(await countRows(client, "admin_action")).toBe(0);
  });

  it("ADMIN_EMAILS가 비어 있으면 누구도 관리자가 아니다", async () => {
    vi.stubEnv("ADMIN_EMAILS", "");
    session.claims = { sub: "u-1", email: "admin@example.com", app_metadata: { provider: "google" } };
    const res = await createRoundAction(null, form());
    expect(res).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(await countRows(client, "exam_round")).toBe(0);
  });

  it.each([
    ["email", { provider: "email" }],
    ["provider 없음", undefined],
  ])("AD-10: Google이 아닌 세션(%s)은 허용 목록 이메일이어도 FORBIDDEN, DB 변화 없음", async (_label, appMetadata) => {
    session.claims = { sub: "u-email", email: "admin@example.com", app_metadata: appMetadata };
    const res = await createRoundAction(null, form());
    expect(res).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(await countRows(client, "exam_round")).toBe(0);
    expect(await countRows(client, "admin_action")).toBe(0);
  });

  it.each([
    ["세션 없음", null],
    ["허용 목록 밖", { sub: "u-1", email: "intruder@example.com", app_metadata: { provider: "google" } }],
    ["Google 아닌 관리자 이메일", { sub: "u-email", email: "admin@example.com", app_metadata: { provider: "email" } }],
  ])("/admin: %s → /admin/login으로 리다이렉트", async (_label, claims) => {
    session.claims = claims;
    const err = await AdminPanel().then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(Error);
    const digest = (err as { digest?: string }).digest ?? "";
    expect(digest).toMatch(/^NEXT_REDIRECT;/);
    expect(digest).toContain("/admin/login");
  });
});

describe("E02-REQ-04: 관리자 회차 입력", () => {
  it("관리자 → published 저장 + admin_action 기록", async () => {
    session.claims = { sub: "u-admin", email: "Admin@Example.com", app_metadata: { provider: "google" } };
    const res = await createRoundAction(null, form());
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.status).toBe("published");
    expect(res.data.reflectedAt).toBeInstanceOf(Date);

    const audit = await client.query<{ admin_email: string; action: string; target_id: string }>(
      "SELECT admin_email, action, target_id FROM admin_action",
    );
    expect(audit.rows).toEqual([
      { admin_email: "admin@example.com", action: "exam_round.create", target_id: res.data.id },
    ]);
  });

  it("관리자라도 출처 URL이 없으면 VALIDATION_FAILED, DB 변화 없음", async () => {
    session.claims = { sub: "u-admin", email: "admin@example.com", app_metadata: { provider: "google" } };
    const res = await createRoundAction(null, form({ sourceUrl: "" }));
    expect(res).toMatchObject({ ok: false, error: { code: "VALIDATION_FAILED" } });
    expect(await countRows(client, "exam_round")).toBe(0);
    expect(await countRows(client, "admin_action")).toBe(0);
  });

  it("관리자 날짜 없는 입력 → tbd", async () => {
    session.claims = { sub: "u-admin", email: "admin@example.com", app_metadata: { provider: "google" } };
    const res = await createRoundAction(
      null,
      form({ registrationStart: "", registrationEnd: "", examDate: "", resultDate: "" }),
    );
    expect(res.ok && res.data.status).toBe("tbd");
  });
});
