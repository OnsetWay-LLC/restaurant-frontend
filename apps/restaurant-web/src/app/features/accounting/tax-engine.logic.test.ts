import { describe, expect, it } from "vitest";

import {
  adjustmentBody,
  adjustmentProblems,
  calendarTone,
  canRecordPayment,
  changedClasses,
  cloneBody,
  cloneProblems,
  customsBody,
  customsProblems,
  documentLink,
  editableTemplate,
  emptyCustomsLine,
  hasCustomsProblems,
  isBlockingWarning,
  issueCounts,
  listOf,
  looksLikeId,
  parseSampleFacts,
  parseTemplateBody,
  paymentBody,
  paymentProblems,
  pickLabel,
  rateBody,
  rateProblems,
  reconTone,
  regimeBody,
  regimeProblems,
  roundingNotable,
  specialGroupBody,
  specialGroupProblems,
  templateActions,
  type CustomsValues,
} from "./tax-engine/tax-engine-logic";

describe("output tax ledger (ACC addendum §1)", () => {
  it("links each document type to its screen", () => {
    expect(documentLink("pos_invoice", "a")).toBe("/pos/invoices/a");
    expect(documentLink("pos_refund", "a")).toBe("/pos/refunds/a");
    expect(documentLink("sal_invoice", "a")).toBe("/sales/invoices/a");
    expect(documentLink("sal_void", "a")).toBe("/sales/invoices/a");
    expect(documentLink("sal_credit_note", "a")).toBe("/sales/credit-notes/a");
    expect(documentLink("other", "a")).toBeNull();
    expect(documentLink("dlv_platform_order", "a")).toBeNull();
    expect(documentLink("pos_invoice", null)).toBeNull();
  });

  it("colours the reconciliation", () => {
    expect(reconTone("reconciled")).toBe("success");
    expect(reconTone("differences")).toBe("warning");
    expect(reconTone("accounts_not_mapped")).toBe("danger");
    expect(reconTone(undefined)).toBe("neutral");
  });

  it("flags rounding over a few fils", () => {
    expect(roundingNotable("0.0100")).toBe(false);
    expect(roundingNotable("-0.0600")).toBe(true);
    expect(roundingNotable(null)).toBe(false);
  });

  it("reads lists in both shapes", () => {
    expect(listOf([1])).toEqual([1]);
    expect(listOf({ items: [2] })).toEqual([2]);
    expect(listOf(null)).toEqual([]);
  });
});

describe("internal return (T2 §2)", () => {
  it("knows the blocking warnings", () => {
    expect(isBlockingWarning("SALES_LINES_WITHOUT_TAX_GROUP")).toBe(true);
    expect(isBlockingWarning("CUSTOMS_DOCUMENTS_NOT_REVIEWED")).toBe(true);
    expect(isBlockingWarning("SALES_BY_RATE_FROM_LEDGER")).toBe(false);
    expect(isBlockingWarning("ANY", true)).toBe(true);
  });

  it("records a payment only while something is due", () => {
    expect(canRecordPayment({ state: "unpaid" })).toBe(true);
    expect(canRecordPayment({ state: "partial" })).toBe(true);
    expect(canRecordPayment({ state: "paid" })).toBe(false);
    expect(canRecordPayment(null)).toBe(false);
  });

  it("checks the payment against what's left and today", () => {
    expect(paymentProblems({ amount: "50", paidOn: "2026-11-01" }, "100.0000", "2026-11-10")).toEqual({});
    expect(paymentProblems({ amount: "150", paidOn: "2026-11-01" }, "100.0000", "2026-11-10").amount).toBe("taxEngine.errors.overDue");
    expect(paymentProblems({ amount: "0", paidOn: "2026-11-01" }, null, "2026-11-10").amount).toBe("taxEngine.errors.positive");
    expect(paymentProblems({ amount: "5", paidOn: "2026-12-01" }, null, "2026-11-10").paidOn).toBe("taxEngine.errors.future");
    expect(paymentBody({ amount: "12,5", paidOn: "2026-11-01", reference: " " })).toEqual({ amount: "12.5", paid_on: "2026-11-01" });
  });

  it("colours the filing calendar", () => {
    expect(calendarTone("draft", true)).toBe("danger");
    expect(calendarTone("paid", true)).toBe("success");
    expect(calendarTone("filed", false)).toBe("info");
    expect(calendarTone("not_started", false)).toBe("neutral");
  });

  it("never shows ids and picks the language", () => {
    expect(looksLikeId("7b1c2d3e-0000-4000-8000-123456789abc")).toBe(true);
    expect(looksLikeId("Sara Ali")).toBe(false);
    expect(pickLabel("عربي", "English", "ar")).toBe("عربي");
    expect(pickLabel("عربي", "English", "de")).toBe("English");
    expect(pickLabel(null, "", "en", "x")).toBe("x");
  });
});

describe("templates (T2 §5)", () => {
  it("offers actions by status", () => {
    expect(templateActions("draft", true)).toMatchObject({ edit: true, activate: true, remove: true, archive: false });
    expect(templateActions("active", true)).toMatchObject({ edit: false, archive: true, clone: true });
    expect(templateActions("archived", true)).toMatchObject({ preview: false, clone: true });
    expect(templateActions("draft", false)).toMatchObject({ edit: false, clone: false, validate: true });
  });

  it("parses the JSON body", () => {
    expect(parseTemplateBody("{")).toEqual({ error: "taxEngine.errors.json" });
    expect(parseTemplateBody("{}")).toEqual({ error: "taxEngine.errors.boxes" });
    expect(parseTemplateBody('{"boxes":[]}')).toEqual({ body: { boxes: [] } });
    expect(parseSampleFacts("")).toEqual({ facts: null });
    expect(parseSampleFacts("[1]")).toEqual({ error: "taxEngine.errors.json" });
  });

  it("keeps only editable fields", () => {
    expect(editableTemplate({ id: "x", status: "draft", version: 2, name_en: "A", boxes: [] })).toEqual({ name_en: "A", boxes: [] });
  });

  it("counts issues", () => {
    expect(issueCounts([{ severity: "error" }, { severity: "warning" }, { severity: "warning" }])).toEqual({ errors: 1, warnings: 2 });
  });

  it("clones with an optional new code", () => {
    expect(cloneProblems({ newCode: "jo gst", country: "" }).newCode).toBe("taxEngine.errors.code");
    expect(cloneProblems({ newCode: "", country: "jor" }).country).toBe("taxEngine.errors.country");
    expect(cloneBody({ newCode: " SA_VAT ", nameAr: "", nameEn: "VAT", country: "SA" })).toEqual({ new_code: "SA_VAT", name_en: "VAT", country_code: "SA" });
  });
});

describe("regimes and rates (T2 §5)", () => {
  const regime = { code: "JO_GST", country: "JO", kind: "gst", nameAr: "أ", nameEn: "A", taxNameAr: "ض", taxNameEn: "T", authorityAr: "", authorityEn: "", notes: "" };

  it("checks and builds a regime", () => {
    expect(regimeProblems(regime)).toEqual({});
    expect(regimeProblems({ ...regime, country: "J" }).country).toBe("taxEngine.errors.country");
    expect(regimeBody(regime, true)).toMatchObject({ code: "JO_GST", country_code: "JO", tax_kind: "gst", authority_ar: undefined });
    expect(regimeBody(regime, false)).not.toHaveProperty("code");
  });

  it("checks and builds a rate", () => {
    const rate = { code: "STD", nameAr: "أ", nameEn: "A", treatment: "standard", rate: "16", from: "2026-01-01", to: "", source: "" };

    expect(rateProblems(rate)).toEqual({});
    expect(rateProblems({ ...rate, rate: "120" }).rate).toBe("taxEngine.errors.percent");
    expect(rateProblems({ ...rate, to: "2025-01-01" }).to).toBe("taxEngine.errors.range");
    expect(rateBody(rate)).toEqual({ code: "STD", name_ar: "أ", name_en: "A", treatment: "standard", rate_value: "16", effective_from: "2026-01-01" });
  });
});

describe("adjustments (T2 §7)", () => {
  it("checks and builds", () => {
    const values = { templateCode: "JO_GST", direction: "in_favour_registrant", date: "2026-11-01", amount: "10", reason: "fix", reference: "" };

    expect(adjustmentProblems(values)).toEqual({});
    expect(adjustmentProblems({ ...values, reason: "x" }).reason).toBe("taxEngine.errors.reason");
    expect(adjustmentBody(values, "b1")).toEqual({ template_code: "JO_GST", direction: "in_favour_registrant", adjustment_date: "2026-11-01", amount: "10", reason: "fix", book_branch_id: "b1" });
  });
});

describe("customs (T2 §6)", () => {
  const base: CustomsValues = { number: "C-1", type: "import", date: "2026-11-01", center: "", supplier: "", supplierCountry: "", deferred: false, deferralRef: "", deferredUntil: "", notes: "", lines: [{ ...emptyCustomsLine(), value: "100", taxRate: "16" }] };

  it("checks the declaration and its lines", () => {
    expect(hasCustomsProblems(customsProblems(base))).toBe(false);
    expect(customsProblems({ ...base, type: "export", deferred: true }).fields.deferred).toBe("taxEngine.errors.deferralImportOnly");
    expect(customsProblems({ ...base, lines: [{ ...emptyCustomsLine(), value: "5" }] }).lines[0]?.tax).toBe("taxEngine.errors.taxOrRate");
    expect(customsProblems({ ...base, lines: [] }).fields.lines).toBe("taxEngine.errors.lines");
  });

  it("sends deferral only for imports", () => {
    expect(customsBody({ ...base, deferred: true, deferralRef: "D1" })).toMatchObject({ tax_deferred: true, deferral_decision_ref: "D1" });
    expect(customsBody({ ...base, type: "export" })).not.toHaveProperty("tax_deferred");
    expect(customsBody(base).lines[0]).toMatchObject({ value: "100", tax_rate: "16", tax_amount: undefined });
  });
});

describe("return classes + special tax (T2 §7)", () => {
  it("sends only changed classes", () => {
    const before = [{ tax_group_code: "A", return_class: null }, { tax_group_code: "B", return_class: "export" }];

    expect(changedClasses(before, { A: null, B: null })).toEqual([{ tax_group_code: "B", return_class: null }]);
  });

  it("checks a special group", () => {
    const values = { code: "TOB", nameAr: "أ", nameEn: "A", method: "specific", unit: "", rate: "1", from: "2026-01-01", country: "", reference: "" };

    expect(specialGroupProblems(values, true).unit).toBe("taxEngine.errors.required");
    expect(specialGroupProblems({ ...values, unit: "pack" }, true)).toEqual({});
    expect(specialGroupBody({ ...values, unit: "pack" }, false)).toEqual({ name_ar: "أ", name_en: "A", reference: undefined });
  });
});
