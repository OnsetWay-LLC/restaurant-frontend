import { describe, expect, it } from "vitest";

import { cleanCode, cleanHash, periodOf, titleOf, verdictOf, verdictTone, type VerifyResult } from "./verify-report";

const result = (patch: Partial<VerifyResult>): VerifyResult => ({
  valid: true,
  status: "valid",
  serial_no: "RPT-1",
  report_key: "trial-balance",
  title: "Trial balance",
  title_ar: "ميزان المراجعة",
  format: "xlsx",
  issued_at: "2026-11-04T08:00:00Z",
  params: { from: "2026-01-01", to: "2026-01-31", branch_id: "x" },
  branch_id: null,
  row_count: 10,
  content_sha256: "ab",
  hash_match: null,
  org_name: "Northwell",
  revoked_at: null,
  ...patch,
});

describe("verdictOf", () => {
  it("reads the server answer", () => {
    expect(verdictOf(null)).toBe("notFound");
    expect(verdictOf(result({ hash_match: true }))).toBe("authentic");
    expect(verdictOf(result({}))).toBe("unchecked");
    expect(verdictOf(result({ hash_match: false }))).toBe("mismatch");
    expect(verdictOf(result({ valid: false, status: "revoked" }))).toBe("revoked");
    expect(verdictTone("mismatch")).toBe("warning");
    expect(verdictTone("revoked")).toBe("danger");
  });
});

describe("input", () => {
  it("keeps only a plausible code and hash", () => {
    expect(cleanCode("AB12-cd")).toBe("AB12-cd");
    expect(cleanCode("../x")).toBeNull();
    expect(cleanHash("ABCDEF0123456789")).toBe("abcdef0123456789");
    expect(cleanHash("abc")).toBeNull();
  });

  it("shows the title and period", () => {
    expect(titleOf(result({}), "ar")).toBe("ميزان المراجعة");
    expect(titleOf(result({ title: null }), "en")).toBe("ميزان المراجعة");
    expect(periodOf(result({}).params)).toEqual({ from: "2026-01-01", to: "2026-01-31", asOf: undefined });
  });
});
