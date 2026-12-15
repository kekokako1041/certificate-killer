import { z } from "zod";
import { isValidCalendarDate, parseKstDateTimeLocal } from "@/lib/time";

const blankToNull = (v: unknown) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "string") {
    const t = v.trim();
    return t === "" ? null : t;
  }
  return v;
};

/** 비어 있으면 null(공식 날짜 없음, INV-5). 값이 있으면 실제 달력 날짜 `YYYY-MM-DD`. */
const optionalCalendarDate = z.preprocess(
  blankToNull,
  z
    .string()
    .refine(isValidCalendarDate, { message: "날짜는 YYYY-MM-DD 형식의 실제 날짜여야 합니다." })
    .nullable(),
);

/** 확인 시각: Date 또는 `datetime-local` 문자열(KST로 해석) 또는 ISO 8601(오프셋 포함). */
const requiredInstant = z.preprocess(
  (v) => {
    const b = blankToNull(v);
    if (typeof b !== "string") return b ?? undefined;
    const local = parseKstDateTimeLocal(b);
    if (local) return local;
    if (/(Z|[+-]\d{2}:\d{2})$/.test(b)) return new Date(b);
    return new Date(NaN);
  },
  z.date({ error: "출처 확인 시각은 필수입니다." }),
);

export const roundInputSchema = z
  .object({
    examId: z.uuid({ error: "시험을 선택하세요." }),
    name: z
      .string({ error: "회차명은 필수입니다." })
      .trim()
      .min(1, { error: "회차명은 필수입니다." })
      .max(100, { error: "회차명은 100자 이하입니다." }),
    registrationStart: optionalCalendarDate,
    registrationEnd: optionalCalendarDate,
    examDate: optionalCalendarDate,
    resultDate: optionalCalendarDate,
    // INV-4: 출처 URL 필수, http(s) URL만.
    sourceUrl: z
      .string({ error: "출처 URL은 필수입니다." })
      .trim()
      .min(1, { error: "출처 URL은 필수입니다." })
      .pipe(z.httpUrl({ error: "출처 URL은 http(s) 주소여야 합니다." })),
    sourceCheckedAt: requiredInstant,
    // S1-REQ-02: 출처 게시일. 비어 있으면 null.
    sourcePublishedAt: optionalCalendarDate,
  })
  .superRefine((v, ctx) => {
    if (v.registrationStart && v.registrationEnd && v.registrationEnd < v.registrationStart) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationEnd"],
        message: "접수 마감일은 접수 시작일보다 앞설 수 없습니다.",
      });
    }
  });

export type RoundInput = z.infer<typeof roundInputSchema>;

export function formatIssues(error: z.ZodError): string {
  return error.issues.map((i) => i.message).join(" ");
}
