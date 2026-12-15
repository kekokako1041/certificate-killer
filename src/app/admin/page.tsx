import { Suspense } from "react";
import { AdminPanel } from "./admin-panel";

// 관리자 회차 입력 화면. 매 요청 관리자 판정(AD-10)은 AdminPanel이 한다.
export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
      <h1 className="text-2xl font-bold">회차 입력</h1>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-neutral-500">확인 중…</p>}>
          <AdminPanel />
        </Suspense>
      </div>
    </main>
  );
}
