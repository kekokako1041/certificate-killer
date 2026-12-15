import { connection } from "next/server";
import { Suspense } from "react";
import { listPublicRounds } from "@/modules/schedule";
import { RoundList } from "./round-list";

// 공개 일정 화면. 로그인 없이 누구나 본다 (E02-REQ-17).
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
      <h1 className="text-2xl font-bold">시험 일정</h1>
      <p className="mt-1 text-sm text-neutral-500">
        공식 출처에서 확인한 회차별 접수·시험·발표 일정입니다. 공식 날짜가 없는 칸은 &quot;미정&quot;입니다.
      </p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-neutral-500">일정을 불러오는 중…</p>}>
          <Rounds />
        </Suspense>
      </div>
    </main>
  );
}

async function Rounds() {
  // 요청마다 DB에서 읽는다. 빌드 시점 프리렌더에서 DB에 접속하지 않는다.
  await connection();
  const rounds = await listPublicRounds();
  return <RoundList rounds={rounds} />;
}
