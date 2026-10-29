import { describe, expect, it } from "vitest";

import {
  auditChanges,
  branchConfigSchema,
  differenceTone,
  exemptionActions,
  exemptionFileError,
  exemptionFormSchema,
  formatRate,
  issueTab,
  mapBranch,
  mapSettings,
  mapSetupStatus,
  missingParts,
  overrideFormSchema,
  periodFormSchema,
  periodPreview,
  rateFormSchema,
  rateState,
  rateTimelines,
  serviceFormSchema,
  serviceFormValues,
  toBranchConfig,
  toComputeRequest,
  toServicePatch,
} from "./tax-logic";

import type { TaxGroup, TaxRate } from "./tax.types";

const TODAY = "2026-10-28";

const rate = (over: Partial<TaxRate>): TaxRate => ({
  id: "r",
  groupId: "g1",
  groupCode: "STANDARD",
  groupName: "Sales tax",
  countryCode: "JO",
  rate: 16,
  effectiveFrom: "2026-01-01",
  effectiveTo: null,
  cancelledAt: null,
  ...over,
});

const group = (over: Partial<TaxGroup>): TaxGroup => ({
  id: "g1",
  code: "STANDARD",
  name: "Sales tax",
  description: null,
  treatment: "standard",
  isActive: true,
  usage: null,
  ...over,
});

describe("settings (TAX §2)", () => {
  it("nothing is assumed: unset stays null, never zero", () => {
    const settings = mapSettings({
      tax_basis: null,
      price_includes_tax: null,
      service_charge_enabled: null,
      service_charge_rate: null,
      service_charge_taxable: null,
      service_charge_treatment: null,
      service_charge_channels: null,
      tax_period_months: null,
      tax_period_start_date: null,
      service_charge_exempt_items: [{ item_id: "i1", name: null }],
    });

    expect(settings).toMatchObject({ taxBasis: null, priceIncludesTax: null, serviceChargeEnabled: false, serviceChargeRate: null, serviceChargeChannels: [] });
    expect(settings.exemptItems).toEqual([{ id: "i1", name: "—" }]);
  });

  it("service charge on: rate, taxed yes/no (no default), who and channels are all needed", () => {
    const off = serviceFormValues(null);

    expect(serviceFormSchema.safeParse(off).success).toBe(true);

    const on = { ...off, enabled: true };
    const issues = serviceFormSchema.safeParse(on).error?.issues.map((issue) => issue.path[0]);

    expect(issues).toEqual(["rate", "taxable", "treatment", "channels"]);
    expect(serviceFormSchema.safeParse({ ...on, rate: "10", taxable: "no", treatment: "revenue", channels: ["dine_in"] }).success).toBe(true);
    expect(serviceFormSchema.safeParse({ ...on, rate: "0", taxable: "no", treatment: "revenue", channels: ["dine_in"] }).success).toBe(false);
  });

  it("service charge body: off sends only the switch", () => {
    expect(toServicePatch({ enabled: false, rate: "10", taxable: "yes", treatment: "revenue", channels: ["dine_in"] })).toEqual({ service_charge_enabled: false });
    expect(toServicePatch({ enabled: true, rate: "12,5", taxable: "yes", treatment: "staff_payable", channels: ["dine_in", "delivery"] })).toEqual({
      service_charge_enabled: true,
      service_charge_rate: 12.5,
      service_charge_taxable: true,
      service_charge_treatment: "staff_payable",
      service_charge_channels: ["dine_in", "delivery"],
    });
  });

  it("tax period: both or neither; the next periods from the start", () => {
    expect(periodFormSchema.safeParse({ months: "", startDate: "" }).success).toBe(true);
    expect(periodFormSchema.safeParse({ months: "2", startDate: "" }).success).toBe(false);
    expect(periodFormSchema.safeParse({ months: "", startDate: "2026-01-01" }).success).toBe(false);
    expect(periodFormSchema.safeParse({ months: "5", startDate: "2026-01-01" }).success).toBe(false);
    expect(periodPreview(2, "2026-01-01")).toEqual([
      { from: "2026-01-01", to: "2026-02-28" },
      { from: "2026-03-01", to: "2026-04-30" },
      { from: "2026-05-01", to: "2026-06-30" },
    ]);
  });
});

describe("rates (TAX §4, §7)", () => {
  it("where a rate stands today", () => {
    expect(rateState(rate({}), TODAY)).toBe("current");
    expect(rateState(rate({ effectiveFrom: "2026-11-01" }), TODAY)).toBe("scheduled");
    expect(rateState(rate({ effectiveTo: "2026-10-27" }), TODAY)).toBe("past");
    expect(rateState(rate({ effectiveFrom: "2026-11-01", cancelledAt: "x" }), TODAY)).toBe("cancelled");
  });

  it("one timeline per standard group × country, newest first; a branch country shows even without a rate", () => {
    const rates = [rate({ id: "a", effectiveTo: "2026-10-31" }), rate({ id: "b", rate: 18, effectiveFrom: "2026-11-01" })];
    const lines = rateTimelines(rates, [group({}), group({ id: "g2", code: "ZERO", treatment: "zero_rated" })], ["JO", "SA"], TODAY);

    expect(lines.map((line) => [line.groupCode, line.countryCode, line.current?.id ?? null])).toEqual([
      ["STANDARD", "JO", "a"],
      ["STANDARD", "SA", null],
    ]);
    expect(lines[0]?.rates.map((entry) => entry.id)).toEqual(["b", "a"]);
  });

  it("forms: 0–100 with 4 decimals, from today on; a branch rate needs a reason", () => {
    const schema = rateFormSchema(TODAY);
    const ok = { groupId: "g1", countryCode: "jo", rate: "16", effectiveFrom: TODAY };

    expect(schema.safeParse(ok).success).toBe(true);
    expect(schema.safeParse({ ...ok, rate: "100.5" }).success).toBe(false);
    expect(schema.safeParse({ ...ok, rate: "7.12345" }).success).toBe(false);
    expect(schema.safeParse({ ...ok, countryCode: "JOR" }).success).toBe(false);
    expect(schema.safeParse({ ...ok, effectiveFrom: "2026-10-27" }).success).toBe(false);
    expect(overrideFormSchema(TODAY).safeParse({ groupId: "g1", rate: "8", effectiveFrom: TODAY, reason: " " }).success).toBe(false);
  });

  it("a branch's difference: lower green, higher red", () => {
    expect(differenceTone(-8)).toBe("success");
    expect(differenceTone(2)).toBe("danger");
    expect(differenceTone(null)).toBe("neutral");
    expect(formatRate(16)).toBe("16%");
    expect(formatRate(7.5)).toBe("7.5%");
  });
});

describe("branches (TAX §6)", () => {
  const branch = mapBranch({
    id: "b1",
    code: "AB01",
    name: "Abdoun",
    country_code: "JO",
    currency_code: "JOD",
    timezone_code: "Asia/Amman",
    is_head_office: false,
    status: "active",
    tax_registration_number: "123",
    commercial_registration_number: null,
    einvoice_system: null,
    exemption_approval_threshold: "20.0000",
    active_overrides: 1,
  });

  it("sends only what changed; empty clears", () => {
    expect(toBranchConfig(branch, { taxRegistrationNumber: "123", commercialRegistrationNumber: "", einvoiceSystem: "jofotara", exemptionThreshold: "" })).toEqual({
      einvoice_system: "JOFOTARA",
      exemption_approval_threshold: null,
    });
    expect(branchConfigSchema.safeParse({ taxRegistrationNumber: "", commercialRegistrationNumber: "", einvoiceSystem: "ZA-TCA", exemptionThreshold: "" }).success).toBe(false);
  });
});

describe("setup checklist (TAX §8)", () => {
  it("errors first; unknown codes keep the server's message; each issue knows where it's fixed", () => {
    const status = mapSetupStatus({
      ready: false,
      issues: [
        { severity: "warning", code: "TAX_REGISTRATION_MISSING", branch_id: "b1" },
        { severity: "error", code: "RATE_MISSING", country_code: "JO", tax_group_code: "STANDARD" },
        { severity: "warning", code: "SOMETHING_NEW", message: "New check" },
      ],
    });

    expect(status.issues.map((issue) => issue.code)).toEqual(["RATE_MISSING", "TAX_REGISTRATION_MISSING", "SOMETHING_NEW"]);
    expect(status.issues[2]).toMatchObject({ known: false, message: "New check" });
    expect(issueTab("RATE_MISSING")).toBe("rates");
    expect(issueTab("CHANNEL_GROUP_MISSING")).toBe("calculation");
    expect(issueTab("MENU_TAX_GROUP_UNKNOWN")).toBeNull();
  });

  it("change log: only the fields that moved", () => {
    expect(auditChanges({ rate_value: "16.0000", updated_at: "a" }, { rate_value: "18.0000", updated_at: "b", reason: "x" })).toEqual([
      { field: "rate_value", before: "16.0000", after: "18.0000" },
      { field: "reason", before: null, after: "x" },
    ]);
  });
});

describe("compute preview (TAX §10)", () => {
  it("an item line, or a free line with a group; empty lines left out", () => {
    const body = toComputeRequest({
      branchId: "b1",
      channel: "dine_in",
      transactionAt: "",
      tip: "2",
      exemptionId: "",
      lines: [
        { key: "1", itemId: "i1", itemName: "Burger", groupCode: "", quantity: "2", unitPrice: "5.5", discount: "1" },
        { key: "2", itemId: "", itemName: "", groupCode: "", quantity: "1", unitPrice: "", discount: "" },
        { key: "3", itemId: "", itemName: "", groupCode: "STANDARD", quantity: "", unitPrice: "3", discount: "" },
      ],
    });

    expect(body).toEqual({
      branch_id: "b1",
      channel: "dine_in",
      lines: [
        { line_no: 1, item_id: "i1", quantity: 2, unit_price: 5.5, discount_amount: 1 },
        { line_no: 2, tax_group_code: "STANDARD", quantity: 1, unit_price: 3 },
      ],
      tip_amount: 2,
      exemption_id: null,
      source_document_type: "preview",
    });
  });

  it("set-up missing: names or objects", () => {
    const error = (missing: unknown) => ({ isAxiosError: true, response: { status: 409, data: { code: "TAX_CONFIG_MISSING", missing } } });

    expect(missingParts(error(["tax_basis"]))).toEqual([{ part: "tax_basis", channel: null, groupCode: null, countryCode: null }]);
    expect(missingParts(error([{ field: "rate", tax_group_code: "STANDARD", country_code: "JO" }]))[0]).toMatchObject({ part: "rate", groupCode: "STANDARD", countryCode: "JO" });
  });
});

describe("exemptions (TAX §12–§13)", () => {
  it("certificate number only when the reason asks for it", () => {
    const reasons = [
      { id: "1", code: "EMBASSY", name: "Embassy", requiresCertificate: true, requiresAttachment: true, isActive: true, sortOrder: 0 },
      { id: "2", code: "CHARITY", name: "Charity", requiresCertificate: false, requiresAttachment: false, isActive: true, sortOrder: 1 },
    ];
    const values = { branchId: "b1", reasonCode: "EMBASSY", entityName: "Embassy of Japan", certificateNo: "", notes: "", taxAmount: "16" };
    const schema = exemptionFormSchema(reasons);

    expect(schema.safeParse(values).success).toBe(false);
    expect(schema.safeParse({ ...values, reasonCode: "CHARITY" }).success).toBe(true);
    expect(schema.safeParse({ ...values, reasonCode: "CHARITY", taxAmount: "0" }).success).toBe(false);
  });

  it("who may do what — never decide on your own request", () => {
    const pending = { status: "pending_approval" as const, requestedBy: "u1" };
    const all = { request: true, approve: true };

    expect(exemptionActions(pending, all, "u2")).toEqual({ approve: true, reject: true, cancel: true, upload: true });
    expect(exemptionActions(pending, all, "u1")).toMatchObject({ approve: false, reject: false, cancel: true });
    expect(exemptionActions({ status: "approved", requestedBy: "u1" }, all, "u2")).toEqual({ approve: false, reject: false, cancel: true, upload: true });
    expect(exemptionActions({ status: "used", requestedBy: "u1" }, all, "u2")).toEqual({ approve: false, reject: false, cancel: false, upload: false });
  });

  it("the certificate: PDF / JPG / PNG up to 10 MB", () => {
    const file = (type: string, size: number) => ({ type, size }) as File;

    expect(exemptionFileError(file("image/png", 1000))).toBeNull();
    expect(exemptionFileError(file("image/gif", 1000))).toBe("type");
    expect(exemptionFileError(file("application/pdf", 11 * 1024 * 1024))).toBe("size");
  });
});
