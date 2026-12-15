import { redirect } from "next/navigation";
import { requireAdmin } from "@/modules/account";
import { listExams } from "@/modules/schedule";
import { toKstDateTimeLocal } from "@/lib/time";
import { signOutAction } from "./actions";
import { RoundForm } from "./round-form";

/** 관리자가 아니면(세션 없음 또는 허용 목록 밖) 로그인 화면으로 보낸다 (E02-REQ-06). */
export async function AdminPanel() {
  const auth = await requireAdmin();
  if (!auth.ok) redirect("/admin/login");

  const exams = await listExams();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between text-sm text-neutral-500">
        <span>{auth.data.email}</span>
        <form action={signOutAction}>
          <button type="submit" className="underline underline-offset-2">
            로그아웃
          </button>
        </form>
      </div>
      <RoundForm exams={exams} defaultCheckedAt={toKstDateTimeLocal(new Date())} />
    </div>
  );
}
