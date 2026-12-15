"use server";

import { redirect } from "next/navigation";
import { recordAdminAction, requireAdmin, signOut } from "@/modules/account";
import { createRound, type CreatedRound } from "@/modules/schedule";
import { fail, type Result } from "@/lib/result";

const ROUND_FIELDS = [
  "examId",
  "name",
  "registrationStart",
  "registrationEnd",
  "examDate",
  "resultDate",
  "sourceUrl",
  "sourceCheckedAt",
  "sourcePublishedAt",
] as const;

export type CreateRoundState = Result<CreatedRound> | null;

/** 관리자 회차 입력: requireAdmin → createRound → admin_action 기록 (E02-REQ-04, -06). */
export async function createRoundAction(_prev: CreateRoundState, formData: FormData): Promise<Result<CreatedRound>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;

  const input: Record<string, unknown> = {};
  for (const key of ROUND_FIELDS) {
    const value = formData.get(key);
    input[key] = typeof value === "string" ? value : undefined;
  }

  let result: Result<CreatedRound>;
  try {
    result = await createRound(input, new Date());
  } catch (err) {
    console.error(
      JSON.stringify({
        module: "schedule",
        event: "create_round_failed",
        level: "error",
        message: err instanceof Error ? err.message : String(err),
      }),
    );
    return fail("INTERNAL_ERROR", "저장 중 오류가 발생했습니다.");
  }

  if (result.ok) {
    try {
      await recordAdminAction({ adminEmail: auth.data.email, action: "exam_round.create", targetId: result.data.id });
    } catch (err) {
      // 회차는 이미 저장됐다. 감사 기록 실패만 남긴다.
      console.error(
        JSON.stringify({
          module: "account",
          event: "admin_action_record_failed",
          level: "error",
          message: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  }
  return result;
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect("/admin/login");
}
