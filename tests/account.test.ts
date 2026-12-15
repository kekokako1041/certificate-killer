import { describe, expect, it } from "vitest";
import { isAdminEmail } from "@/modules/account";

describe("isAdminEmail (AD-10)", () => {
  const env = { ADMIN_EMAILS: " Admin@Example.com , second@example.com ,," };

  it("허용 목록은 소문자·trim으로 비교", () => {
    expect(isAdminEmail("admin@example.com", env)).toBe(true);
    expect(isAdminEmail("  ADMIN@example.COM ", env)).toBe(true);
    expect(isAdminEmail("second@example.com", env)).toBe(true);
  });

  it("목록 밖 이메일·빈 이메일은 거부", () => {
    expect(isAdminEmail("intruder@example.com", env)).toBe(false);
    expect(isAdminEmail("", env)).toBe(false);
    expect(isAdminEmail(null, env)).toBe(false);
  });

  it("ADMIN_EMAILS가 비어 있으면 아무도 관리자가 아니다", () => {
    expect(isAdminEmail("admin@example.com", {})).toBe(false);
    expect(isAdminEmail("admin@example.com", { ADMIN_EMAILS: "" })).toBe(false);
    expect(isAdminEmail("", { ADMIN_EMAILS: " , " })).toBe(false);
  });
});
