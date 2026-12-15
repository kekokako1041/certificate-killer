/** Server Action·모듈 공개 함수의 공통 반환 형식 (Consistency conventions). */
export type ErrorCode = "VALIDATION_FAILED" | "FORBIDDEN" | "EXAM_NOT_FOUND" | "INTERNAL_ERROR";

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string } };

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function fail<T = never>(code: ErrorCode, message: string): Result<T> {
  return { ok: false, error: { code, message } };
}
