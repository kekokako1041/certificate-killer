"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { ExamOption } from "@/modules/schedule";
import { createRoundAction, type CreateRoundState } from "./actions";

const inputClass =
  "mt-1 w-full rounded-md border border-neutral-300 bg-transparent px-3 py-2 text-sm dark:border-neutral-700";
const labelClass = "block text-sm font-medium";

export function RoundForm({ exams, defaultCheckedAt }: { exams: ExamOption[]; defaultCheckedAt: string }) {
  const [state, formAction, pending] = useActionState<CreateRoundState, FormData>(createRoundAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className={labelClass}>
        시험
        <select name="examId" required className={inputClass} defaultValue={exams[0]?.id}>
          {exams.map((exam) => (
            <option key={exam.id} value={exam.id}>
              {exam.name}
            </option>
          ))}
        </select>
      </label>

      <label className={labelClass}>
        회차명
        <input name="name" required maxLength={100} placeholder="예: 제46회" className={inputClass} />
      </label>

      <fieldset className="grid grid-cols-2 gap-4">
        <legend className="mb-2 text-sm text-neutral-500">
          공식 날짜가 아직 없으면 비워 두세요. 네 칸이 모두 비면 &quot;미정&quot; 회차로 저장됩니다.
        </legend>
        <label className={labelClass}>
          접수 시작일
          <input type="date" name="registrationStart" className={inputClass} />
        </label>
        <label className={labelClass}>
          접수 마감일
          <input type="date" name="registrationEnd" className={inputClass} />
        </label>
        <label className={labelClass}>
          시험일
          <input type="date" name="examDate" className={inputClass} />
        </label>
        <label className={labelClass}>
          발표일
          <input type="date" name="resultDate" className={inputClass} />
        </label>
      </fieldset>

      <label className={labelClass}>
        공식 출처 URL
        <input type="url" name="sourceUrl" required placeholder="https://www.dataq.or.kr/..." className={inputClass} />
      </label>

      <div className="grid grid-cols-2 gap-4">
        <label className={labelClass}>
          출처 확인 시각 (KST)
          <input
            type="datetime-local"
            name="sourceCheckedAt"
            required
            defaultValue={defaultCheckedAt}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          출처 게시일 (선택)
          <input type="date" name="sourcePublishedAt" className={inputClass} />
        </label>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
      >
        {pending ? "저장 중…" : "저장"}
      </button>

      {state && !state.ok && (
        <p role="alert" className="text-sm text-red-600">
          저장하지 않았습니다: {state.error.message}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-green-700">
          저장했습니다 ({state.data.status === "published" ? "공개" : "미정"}).{" "}
          <Link href="/" className="underline underline-offset-2">
            일정 화면에서 보기
          </Link>
        </p>
      )}
    </form>
  );
}
