// AD-13: "오늘"과 시각 표시는 Asia/Seoul 기준. 달력 날짜(`date`)는 한국 날짜 문자열 그대로 다룬다.

export const KST_TIME_ZONE = "Asia/Seoul";
export const TBD_LABEL = "미정";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // 한국은 일광절약시간이 없다.
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME_LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** `YYYY-MM-DD`가 실제 달력 날짜인지 검사한다 (예: 2027-02-30은 거짓). */
export function isValidCalendarDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** 달력 날짜 표시. null이면 "미정" (INV-5). 예: `2027-02-20 (토)` */
export function formatDate(value: string | null | undefined): string {
  if (!value) return TBD_LABEL;
  const m = DATE_RE.exec(value);
  if (!m) return value;
  const weekday = WEEKDAYS[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()];
  return `${value} (${weekday})`;
}

function kstParts(value: Date) {
  const shifted = new Date(value.getTime() + KST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`,
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
  };
}

/** 발생 시각을 KST로 표시. 예: `2026-12-15 23:00 KST`. null이면 "미정". */
export function formatDateTimeKst(value: Date | null | undefined): string {
  if (!value) return TBD_LABEL;
  const { date, time } = kstParts(value);
  return `${date} ${time} KST`;
}

/** `<input type="datetime-local">` 값(KST로 해석)을 Date로. 형식이 틀리면 null. */
export function parseKstDateTimeLocal(value: string): Date | null {
  const m = DATE_TIME_LOCAL_RE.exec(value);
  if (!m) return null;
  if (!isValidCalendarDate(`${m[1]}-${m[2]}-${m[3]}`)) return null;
  const [h, mi, s] = [Number(m[4]), Number(m[5]), Number(m[6] ?? 0)];
  if (h > 23 || mi > 59 || s > 59) return null;
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), h, mi, s) - KST_OFFSET_MS;
  return new Date(utc);
}

/** Date를 KST 기준 `<input type="datetime-local">` 값으로. */
export function toKstDateTimeLocal(value: Date): string {
  const { date, time } = kstParts(value);
  return `${date}T${time}`;
}
