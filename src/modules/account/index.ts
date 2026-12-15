import "server-only";
import { adminAction } from "@/db/schema";
import { getDb } from "@/lib/db/client";
import type { Db } from "@/lib/db/types";
import { fail, ok, type Result } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

// AD-10: 관리자 = Supabase 세션 이메일이 ADMIN_EMAILS(쉼표 구분)에 있는 사용자.
// AD-9: `admin_action`은 이 모듈이 소유한다.

export type CurrentUser = { id: string; email: string; provider: string | null };

type AdminEnv = { readonly [key: string]: string | undefined };

function parseAllowlist(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.length > 0),
  );
}

/** 허용 목록 판정. 소문자·trim 비교. 목록이 비어 있으면 아무도 관리자가 아니다. */
export function isAdminEmail(email: string | null | undefined, env: AdminEnv = process.env): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return parseAllowlist(env.ADMIN_EMAILS).has(normalized);
}

/** 현재 요청의 Supabase 세션 사용자. 세션이 없거나 검증에 실패하면 null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;
  const { sub, email, app_metadata } = data.claims;
  if (typeof sub !== "string" || typeof email !== "string" || !email) return null;
  return { id: sub, email, provider: typeof app_metadata?.provider === "string" ? app_metadata.provider : null };
}

/** 매 요청 관리자 판정 (AD-10). 관리자가 아니면 FORBIDDEN. */
export async function requireAdmin(env: AdminEnv = process.env): Promise<Result<CurrentUser>> {
  const user = await getCurrentUser();
  // AD-10: 관리자는 Google 계정만. 다른 공급자(이메일 가입 등) 세션은 허용 목록 이메일이어도 거부.
  if (!user || user.provider !== "google" || !isAdminEmail(user.email, env)) {
    return fail("FORBIDDEN", "관리자만 사용할 수 있습니다.");
  }
  return ok(user);
}

/** 관리자 행위 감사 기록. */
export async function recordAdminAction(
  entry: { adminEmail: string; action: string; targetId: string | null },
  db: Db = getDb(),
): Promise<void> {
  await db.insert(adminAction).values({
    adminEmail: entry.adminEmail.trim().toLowerCase(),
    action: entry.action,
    targetId: entry.targetId,
  });
}

/** 현재 세션 로그아웃. */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
}
