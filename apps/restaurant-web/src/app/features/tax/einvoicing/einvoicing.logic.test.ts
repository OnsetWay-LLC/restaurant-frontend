import { describe, expect, it } from "vitest";

import {
  createReasonBody,
  durationParts,
  exportDetails,
  exportParams,
  exportProblem,
  hasPolicyProblems,
  patchReasonBody,
  policyBody,
  policyProblems,
  policyValues,
  reasonProblems,
  reasonValues,
  rejectionText,
  retrySchedule,
  type EinPolicy,
} from "./einvoicing-logic";

const policy: EinPolicy = { backoff_base_seconds: 30, backoff_max_seconds: 1800, retention_years: 5, retention_by_country: { SA: 6, EG: null }, updated_at: null, updated_by: null };

describe("policy", () => {
  it("reads and checks the values", () => {
    const values = policyValues(policy);

    expect(values.countries).toEqual([{ code: "SA", years: "6" }]);
    expect(hasPolicyProblems(policyProblems(values))).toBe(false);
    expect(policyProblems({ ...values, base: "4" }).base).toBe("einvoicing.policy.errors.base");
    expect(policyProblems({ ...values, base: "60", max: "30" }).max).toBe("einvoicing.policy.errors.maxBelowBase");
    expect(policyProblems({ ...values, countries: [{ code: "SA", years: "6" }, { code: "SA", years: "7" }] }).countries).toEqual({ 1: "einvoicing.policy.errors.countryTwice" });
  });

  it("sends only changes; a removed country goes as null", () => {
    expect(policyBody(policy, policyValues(policy))).toEqual({});
    expect(policyBody(policy, { base: "60", max: "1800", years: "5", countries: [{ code: "JO", years: "7" }] })).toEqual({ backoff_base_seconds: 60, retention_by_country: { SA: null, JO: 7 } });
  });

  it("shows the waits", () => {
    expect(retrySchedule(30, 100, 4)).toEqual([30, 60, 100, 100]);
    expect(durationParts(1800)).toEqual({ value: 30, unit: "minutes" });
    expect(durationParts(7200)).toEqual({ value: 2, unit: "hours" });
    expect(durationParts(45)).toEqual({ value: 45, unit: "seconds" });
  });
});

describe("rejection reasons", () => {
  it("checks and builds the bodies", () => {
    const empty = reasonValues();

    expect(reasonProblems(empty)).toEqual({ countryCode: "einvoicing.reasons.errors.country", errorCode: "einvoicing.reasons.errors.code", messageAr: "einvoicing.reasons.errors.required", actionAr: "einvoicing.reasons.errors.required" });

    const values = { ...empty, countryCode: "jo", errorCode: " INVALID_TIN ", messageAr: "رقم ضريبي خاطئ", actionAr: "صحح الرقم" };

    expect(createReasonBody(values)).toEqual({ country_code: "JO", error_code: "INVALID_TIN", category: "data_error", message_ar: "رقم ضريبي خاطئ", suggested_action_ar: "صحح الرقم", is_retryable: false });
    expect(patchReasonBody(values, { ...values, retryable: true, messageEn: "Wrong TIN" })).toEqual({ message_en: "Wrong TIN", is_retryable: true });
  });

  it("shows the catalogue text or the raw code", () => {
    const base = { raw_code: "X1", raw_message: "raw", category: "unknown", message_ar: null, message_en: null, suggested_action_ar: null, suggested_action_en: null, is_retryable: false, reason_id: null };

    expect(rejectionText({ ...base, known: false }, "ar")).toEqual({ message: "raw", action: null, raw: "X1" });
    expect(rejectionText({ ...base, known: true, message_ar: "خطأ", message_en: "Error", suggested_action_en: "Fix" }, "en")).toEqual({ message: "Error", action: "Fix", raw: null });
  });
});

describe("archive export", () => {
  it("needs both dates and sends payloads only for JSON", () => {
    const values = { from: "", to: "", branchId: "", countryCode: "", format: "csv" as const, includePayloads: true };

    expect(exportProblem(values)).toBe("einvoicing.archive.errors.range");
    expect(exportProblem({ ...values, from: "2026-02-01", to: "2026-01-01" })).toBe("einvoicing.archive.errors.order");
    expect(exportParams({ ...values, from: "2026-01-01", to: "2026-01-31", countryCode: "jo" })).toEqual({ from: "2026-01-01", to: "2026-01-31", format: "csv", country_code: "JO" });
    expect(exportParams({ ...values, from: "2026-01-01", to: "2026-01-31", format: "json" })).toEqual({ from: "2026-01-01", to: "2026-01-31", format: "json", include_payloads: "true" });
    expect(exportDetails({ from: "2026-01-01", to: "2026-01-31", documents: 12 })).toEqual({ from: "2026-01-01", to: "2026-01-31", count: 12, format: null, branchId: null });
  });
});
