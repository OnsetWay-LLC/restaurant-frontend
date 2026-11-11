import {
  describe,
  expect,
  it,
} from "vitest";

import {
  cleanParams,
} from "./pur-api";

import {
  settingsBody,
  settingsDraft,
  settingsProblems,
  type PurchasingSettings,
} from "./settings/purchasing-settings";

import {
  axisTone,
  contactBody,
  contactSchema,
  EMPTY_CONTACT,
  itemBody,
  itemSchema,
  itemValues,
  priceState,
  scoreRange,
  sortScores,
  type SupplierItem,
  type SupplierScore,
} from "./suppliers/extras/supplier-extras";

const SETTINGS: PurchasingSettings = {
  price_tolerance_pct: "2.0000",
  qty_tolerance_pct: "0.0000",
  tolerance_amount: "0.5000",
  over_receipt_pct: "5.0000",
  over_receipt_requires_approval: true,
  unlinked_return_requires_approval: true,
  award_justification_threshold: "10.0000",
  rfq_link_valid_days: 14,
  qc_required: false,
  block_unmatched_invoice: true,
  require_po: false,
  default_payment_terms_days: 30,
};

describe("purchasing settings (PUR §4)", () => {
  it("shows plain numbers and sends nothing when unchanged", () => {
    const draft = settingsDraft(SETTINGS);

    expect(draft.price_tolerance_pct).toBe("2");
    expect(draft.tolerance_amount).toBe("0.5");
    expect(settingsBody(draft, SETTINGS)).toEqual({});
  });

  it("sends only what changed, numbers as JSON numbers", () => {
    const draft = { ...settingsDraft(SETTINGS), price_tolerance_pct: "3,5", qc_required: true, rfq_link_valid_days: "7" };

    expect(settingsBody(draft, SETTINGS)).toEqual({ price_tolerance_pct: 3.5, qc_required: true, rfq_link_valid_days: 7 });
  });

  it("future receipt dates default to off when the server doesn't send the setting (P2)", () => {
    expect(settingsDraft(SETTINGS).allow_future_receipt_date).toBe(false);
    expect(settingsBody({ ...settingsDraft(SETTINGS), allow_future_receipt_date: true }, SETTINGS)).toEqual({ allow_future_receipt_date: true });
  });

  it("checks percentages, amounts and days", () => {
    const draft = { ...settingsDraft(SETTINGS), over_receipt_pct: "120", tolerance_amount: "-1", rfq_link_valid_days: "0", default_payment_terms_days: "0" };
    const problems = settingsProblems(draft);

    expect(problems.over_receipt_pct).toBe("settings.errors.percent");
    expect(problems.tolerance_amount).toBe("settings.errors.amount");
    expect(problems.rfq_link_valid_days).toBe("settings.errors.days");
    expect(problems.default_payment_terms_days).toBeUndefined();
    expect(settingsProblems({ ...settingsDraft(SETTINGS), rfq_link_valid_days: "91", price_tolerance_pct: "1.234" })).toEqual({ rfq_link_valid_days: "settings.errors.days", price_tolerance_pct: "settings.errors.percent" });
  });
});

describe("supplier contacts", () => {
  it("requires a name and a valid email", () => {
    expect(contactSchema.safeParse(EMPTY_CONTACT).success).toBe(false);
    expect(contactSchema.safeParse({ ...EMPTY_CONTACT, name: "Rami", email: "nope" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...EMPTY_CONTACT, name: "Rami", email: "rami@x.jo" }).success).toBe(true);
  });

  it("leaves out empty optional fields", () => {
    expect(contactBody({ ...EMPTY_CONTACT, name: " Rami ", phone: "079" })).toEqual({ name: "Rami", phone: "079", is_primary: false });
  });
});

const ROW: SupplierItem = {
  id: "si-1",
  item_id: "item-tomato",
  item_name: "Tomato",
  uom_id: "uom-kg",
  uom_code: "KG",
  supplier_item_code: "FV-TOM",
  agreed_price: "0.8500",
  currency_code: "JOD",
  tax_group_code: "ZERO",
  min_order_qty: "10.0000",
  lead_time_days: 2,
  is_preferred: true,
  valid_from: null,
  valid_to: null,
  notes: null,
};

describe("supplier items & agreed prices (BR-PUR-01)", () => {
  it("new row: only filled fields, numbers as numbers", () => {
    const values = { ...itemValues(), item_id: "item-rice", uom_id: "uom-kg", agreed_price: "1,2", lead_time_days: "3" };

    expect(itemBody(values)).toEqual({ item_id: "item-rice", uom_id: "uom-kg", agreed_price: 1.2, lead_time_days: 3 });
  });

  it("edit: only changed fields; an emptied field is cleared with null", () => {
    const values = { ...itemValues(ROW), agreed_price: "0.9", min_order_qty: "" };

    expect(itemBody(values, ROW)).toEqual({ agreed_price: 0.9, min_order_qty: 0 });
    expect(itemBody(itemValues(ROW), ROW)).toEqual({});
  });

  it("validates numbers, days and the date range", () => {
    const base = { ...itemValues(), item_id: "i", uom_id: "u" };

    expect(itemSchema.safeParse(base).success).toBe(true);
    expect(itemSchema.safeParse({ ...base, agreed_price: "abc" }).success).toBe(false);
    expect(itemSchema.safeParse({ ...base, lead_time_days: "1.5" }).success).toBe(false);
    expect(itemSchema.safeParse({ ...base, valid_from: "2026-10-10", valid_to: "2026-10-01" }).success).toBe(false);
  });

  it("knows whether the price is in force", () => {
    expect(priceState(ROW, "2026-10-29")).toBe("active");
    expect(priceState({ ...ROW, agreed_price: null }, "2026-10-29")).toBe("none");
    expect(priceState({ ...ROW, valid_from: "2026-11-01" }, "2026-10-29")).toBe("upcoming");
    expect(priceState({ ...ROW, valid_to: "2026-10-28" }, "2026-10-29")).toBe("expired");
  });
});

describe("supplier score (BR-PUR-15)", () => {
  const score = (name: string, value: string | null): SupplierScore => ({
    supplier_id: name,
    supplier_name: name,
    receipts: value ? 1 : 0,
    on_time_pct: null,
    reject_pct: null,
    price_adherence_pct: null,
    return_pct: null,
    score: value,
    grade: null,
  });

  it("always asks for a period: the last 90 days by default", () => {
    expect(scoreRange({}, "2026-11-01")).toEqual({ from: "2026-08-03", to: "2026-11-01" });
    expect(scoreRange({ from: "", to: "" }, "2026-11-01")).toEqual({ from: "2026-08-03", to: "2026-11-01" });
    expect(scoreRange({ from: "2026-01-01" }, "2026-11-01")).toEqual({ from: "2026-01-01", to: "2026-11-01" });
    expect(scoreRange({ to: "2026-06-30" }, "2026-11-01")).toEqual({ from: "2026-04-01", to: "2026-06-30" });
  });

  it("best first, ungraded last", () => {
    expect(sortScores([score("C", null), score("A", "70"), score("B", "95")]).map((row) => row.supplier_name)).toEqual(["B", "A", "C"]);
  });

  it("reads rejects and returns as lower-is-better", () => {
    expect(axisTone("96", "high")).toBe("success");
    expect(axisTone("2", "low")).toBe("success");
    expect(axisTone("25", "low")).toBe("warning");
    expect(axisTone("50", "high")).toBe("danger");
    expect(axisTone(null, "high")).toBe("neutral");
  });
});

describe("request params", () => {
  it("drops empty values", () => {
    expect(cleanParams({ a: "", b: undefined, c: null, d: 0, e: "x" })).toEqual({ d: 0, e: "x" });
  });
});
