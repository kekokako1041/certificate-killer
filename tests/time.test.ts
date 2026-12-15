import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTimeKst,
  isValidCalendarDate,
  parseKstDateTimeLocal,
  toKstDateTimeLocal,
} from "@/lib/time";

describe("time (AD-13)", () => {
  it('E02-REQ-03 / INV-5: null 날짜는 "미정"', () => {
    expect(formatDate(null)).toBe("미정");
    expect(formatDate(undefined)).toBe("미정");
    expect(formatDateTimeKst(null)).toBe("미정");
  });

  it("달력 날짜는 한국 날짜 그대로 요일과 함께", () => {
    expect(formatDate("2027-02-20")).toBe("2027-02-20 (토)");
  });

  it("E02-REQ-02: 확인 시각은 KST로 표시 (UTC 날짜 경계 넘김)", () => {
    expect(formatDateTimeKst(new Date("2026-12-15T15:30:00Z"))).toBe("2026-12-16 00:30 KST");
  });

  it("datetime-local 입력은 KST로 해석", () => {
    expect(parseKstDateTimeLocal("2026-12-16T00:30")?.toISOString()).toBe("2026-12-15T15:30:00.000Z");
    expect(parseKstDateTimeLocal("2026-02-30T10:00")).toBeNull();
    expect(parseKstDateTimeLocal("nope")).toBeNull();
    expect(toKstDateTimeLocal(new Date("2026-12-15T15:30:00Z"))).toBe("2026-12-16T00:30");
  });

  it("실제 달력 날짜만 유효", () => {
    expect(isValidCalendarDate("2028-02-29")).toBe(true);
    expect(isValidCalendarDate("2027-02-29")).toBe(false);
    expect(isValidCalendarDate("2027-2-1")).toBe(false);
  });
});
