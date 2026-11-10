import { describe, expect, it } from "vitest";

import { issueParams, issueProblem, paramEntries, reportDates, reportLabelKey, shortHash, stampFromHeaders, templateBody, templateValues, verifyUrlProblem, type IssueValues } from "./reports-logic";

const base: IssueValues = { key: "trial-balance", format: "xlsx", lang: "ar", from: "", to: "", asOf: "", branchId: "" };

describe("issuing", () => {
  it("asks for the dates each report needs", () => {
    expect(reportDates("balance-sheet")).toBe("as-of");
    expect(reportDates("cash-flow")).toBe("required-range");
    expect(issueProblem({ ...base, key: "" })).toBe("issue.errors.report");
    expect(issueProblem({ ...base, key: "equity-changes" })).toBe("issue.errors.range");
    expect(issueProblem({ ...base, from: "2026-02-01", to: "2026-01-01" })).toBe("issue.errors.order");
    expect(issueProblem(base)).toBeNull();
  });

  it("builds the export query with certify=true", () => {
    expect(issueParams({ ...base, from: "2026-01-01", to: "2026-01-31", branchId: "b1" })).toEqual({ certify: true, format: "xlsx", lang: "ar", branch_id: "b1", from: "2026-01-01", to: "2026-01-31" });
    expect(issueParams({ ...base, key: "balance-sheet", asOf: "2026-01-31", from: "2026-01-01" })).toEqual({ certify: true, format: "xlsx", lang: "ar", as_of: "2026-01-31" });
  });

  it("reads the stamp headers", () => {
    expect(stampFromHeaders({ "x-report-serial": "RPT-1", "x-report-verify-url": "https://a/v", "x-report-sha256": "ab" })).toEqual({ serial: "RPT-1", verifyCode: null, verifyUrl: "https://a/v", qrPayload: "https://a/v", sha256: "ab" });
  });
});

describe("helpers", () => {
  it("formats keys and hashes", () => {
    expect(reportLabelKey("trial-balance")).toBe("reports.keys.trial_balance");
    expect(shortHash("0123456789abcdef0123456789abcdef")).toBe("01234567…89abcdef");
    expect(shortHash(null)).toBe("—");
    expect(paramEntries({ from: "2026-01-01", branch_id: "x", lang: "ar" })).toEqual([["from", "2026-01-01"], ["lang", "ar"]]);
  });

  it("sends only changed template fields", () => {
    const before = templateValues({ org_name: "Northwell", phone: null });
    const after = { ...before, org_name: "Northwell ", phone: "0790000000", footer_text: "" };

    expect(templateBody(before, after)).toEqual({ phone: "0790000000" });
    expect(templateBody(before, { ...before, org_name: "" })).toEqual({ org_name: null });
    expect(verifyUrlProblem("ftp://x")).toBe("template.errors.url");
    expect(verifyUrlProblem("https://app.example.com")).toBeNull();
    expect(verifyUrlProblem("")).toBeNull();
  });
});
