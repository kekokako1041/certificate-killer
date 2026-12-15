import type { PublicRound } from "@/modules/schedule";
import { formatDate, formatDateTimeKst } from "@/lib/time";

const DATE_FIELDS = [
  ["registrationStart", "접수 시작"],
  ["registrationEnd", "접수 마감"],
  ["examDate", "시험일"],
  ["resultDate", "발표일"],
] as const;

/** 공개 일정 목록 (E02-REQ-01, -02, -03). 날짜가 없는 칸은 "미정". */
export function RoundList({ rounds }: { rounds: PublicRound[] }) {
  if (rounds.length === 0) {
    return <p className="text-sm text-neutral-500">아직 등록된 회차가 없습니다.</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {rounds.map((round) => (
        <li key={round.id} className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-medium text-neutral-500">{round.examName}</span>
            <h2 className="text-lg font-semibold">{round.name}</h2>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {DATE_FIELDS.map(([key, label]) => (
              <div key={key}>
                <dt className="text-xs text-neutral-500">{label}</dt>
                <dd className="text-sm">{formatDate(round[key])}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-neutral-500">
            <a
              href={round.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-neutral-800 dark:hover:text-neutral-200"
            >
              공식 출처
            </a>
            <span> · 확인 {formatDateTimeKst(round.sourceCheckedAt)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
