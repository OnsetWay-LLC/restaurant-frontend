import {
  describe,
  expect,
  it,
} from "vitest";

import {
  addressBody,
  addressProblems,
  adjustProblems,
  auditKey,
  humanizeCode,
  preferencePatch,
  readAuditRow,
  readConsentInfo,
  walletDecimals,
  createCustomerBody,
  customerProblems,
  dsarActions,
  dsarCompleteBody,
  dsarDue,
  dsarFileName,
  editCustomerBody,
  EMPTY_ADDRESS,
  EMPTY_CUSTOMER,
  EMPTY_RULES,
  eraseBlockers,
  healthOrderProblem,
  isDuplicatePreference,
  isMaskedPhone,
  isRealDate,
  ladderProblem,
  mergeProblems,
  moneyUnits,
  normalizePhone,
  occasionBody,
  occasionProblems,
  phoneProblem,
  policyProblems,
  preferenceBody,
  preferenceProblems,
  rulesFromValues,
  rulesProblems,
  searchTerm,
  segmentPatch,
  settingsBody,
  settingsProblems,
  tierBody,
  toggleId,
  topupBody,
  topupProblems,
  txDirection,
  valuesFromRules,
  walletAmountProblem,
  type SettingsValues,
} from "./crm-logic";

describe("phone", () => {
  it("normalises what people type", () => {
    expect(normalizePhone(" 079-123 4567 ")).toBe("0791234567");
    expect(normalizePhone("+962 (79) 123-4567")).toBe("+962791234567");
    expect(normalizePhone("00962791234567")).toBe("+962791234567");
    expect(normalizePhone("٠٧٩١٢٣٤٥٦٧")).toBe("0791234567");
    expect(normalizePhone("")).toBe("");
  });

  it("checks length and characters", () => {
    expect(phoneProblem("")).toBe("errors.required");
    expect(phoneProblem("123")).toBe("errors.phone");
    expect(phoneProblem("07912abc")).toBe("errors.phone");
    expect(phoneProblem("0791234567")).toBeNull();
    expect(phoneProblem("+962791234567")).toBeNull();
  });

  it("searches digits as part of a phone", () => {
    expect(searchTerm("079 12")).toBe("07912");
    expect(searchTerm("07")).toBe("07");
    expect(searchTerm("Ahmad")).toBe("Ahmad");
  });

  it("hides masked phones", () => {
    expect(isMaskedPhone("ANON-1a2b3c4d")).toBe(true);
    expect(isMaskedPhone(null)).toBe(true);
    expect(isMaskedPhone("+962791234567")).toBe(false);
  });
});

describe("customer form", () => {
  const today = "2026-11-09";

  it("requires a name and a valid phone", () => {
    expect(customerProblems(EMPTY_CUSTOMER, today)).toEqual({ name: "errors.required", phone: "errors.required" });
    expect(customerProblems({ ...EMPTY_CUSTOMER, name: "Sara", phone: "0791234567", email: "bad", dob: "2030-01-01" }, today)).toEqual({ email: "errors.email", dob: "errors.dob" });
    expect(customerProblems({ ...EMPTY_CUSTOMER, name: "Sara" }, today, false)).toEqual({});
  });

  it("builds the create body with consent", () => {
    expect(createCustomerBody({ ...EMPTY_CUSTOMER, name: " Sara ", phone: "079 123 4567", gender: "female" }, { version: "v2", source: "staff" })).toEqual({
      phone: "0791234567",
      name: "Sara",
      gender: "female",
      consent_given: true,
      consent_source: "staff",
      consent_version: "v2",
    });
  });

  it("patches only what changed, clearing with null", () => {
    const before = { ...EMPTY_CUSTOMER, name: "Sara", phone: "+962791234567", email: "s@x.io", gender: "female" as const };

    expect(editCustomerBody(before, before)).toEqual({});
    expect(editCustomerBody({ ...before, email: "", name: "Sara K" }, before)).toEqual({ name: "Sara K", email: null });
  });
});

describe("preferences", () => {
  it("needs a severity for allergies", () => {
    expect(preferenceProblems({ preference_type: "allergy", value: "Peanuts", severity: "", notes: "" })).toEqual({ severity: "errors.severity" });
    expect(preferenceProblems({ preference_type: "dietary", value: "", severity: "", notes: "" })).toEqual({ value: "errors.required" });
  });

  it("drops the severity for other types", () => {
    expect(preferenceBody({ preference_type: "favorite_item", value: "Mansaf", severity: "mild", notes: "" })).toEqual({ preference_type: "favorite_item", value: "Mansaf" });
  });

  it("spots duplicates whatever the case", () => {
    const rows = [{ preference_type: "allergy", value: "Peanuts" }];

    expect(isDuplicatePreference(rows, { preference_type: "allergy", value: " peanuts " })).toBe(true);
    expect(isDuplicatePreference(rows, { preference_type: "dietary", value: "Peanuts" })).toBe(false);
  });
});

describe("addresses", () => {
  it("validates line 1 and coordinates", () => {
    expect(addressProblems({ ...EMPTY_ADDRESS, line1: "A" })).toEqual({ line1: "errors.tooShort" });
    expect(addressProblems({ ...EMPTY_ADDRESS, line1: "Main st", latitude: "95" })).toEqual({ latitude: "errors.latitude", longitude: "errors.longitude" });
  });

  it("sends filled fields on create and changes on edit", () => {
    expect(addressBody({ ...EMPTY_ADDRESS, line1: "Main st", latitude: "31.9" })).toEqual({ line1: "Main st", latitude: 31.9 });

    const before = { ...EMPTY_ADDRESS, line1: "Main st", city: "Amman", is_default: false };

    expect(addressBody({ ...before, city: "", is_default: true }, before)).toEqual({ city: null, is_default: true });
  });
});

describe("occasions", () => {
  it("knows real dates", () => {
    expect(isRealDate(2, 29)).toBe(true);
    expect(isRealDate(2, 29, 2023)).toBe(false);
    expect(isRealDate(2, 30)).toBe(false);
    expect(isRealDate(4, 31)).toBe(false);
  });

  it("checks and builds the body", () => {
    expect(occasionProblems({ occasion_type: "birthday", month: "2", day: "30", year: "", label: "" })).toEqual({ day: "errors.date" });
    expect(occasionBody({ occasion_type: "anniversary", month: "6", day: "1", year: "2015", label: "" })).toEqual({ occasion_type: "anniversary", month: 6, day: 1, year: 2015 });
  });
});

describe("wallet", () => {
  it("accepts up to 4 decimals above zero", () => {
    expect(walletAmountProblem("")).toBe("errors.required");
    expect(walletAmountProblem("0")).toBe("errors.amount");
    expect(walletAmountProblem("1.12345")).toBe("errors.precision");
    expect(walletAmountProblem("1.1234", 3)).toBe("errors.precision");
    expect(walletAmountProblem("1.123", 3)).toBeNull();
    expect(walletAmountProblem("abc", 3)).toBe("errors.amount");
    expect(walletAmountProblem("12.5")).toBeNull();
    expect(walletAmountProblem("١٠")).toBeNull();
  });

  it("needs a device for cash top-ups", () => {
    const values = { amount: "10", method: "cash" as const, branch_id: "b1", terminal_id: "", reference: "" };

    expect(topupProblems(values)).toEqual({ terminal_id: "errors.terminal" });
    expect(topupBody({ ...values, method: "card", terminal_id: "t1", reference: " 778 " })).toEqual({ amount: "10", method: "card", branch_id: "b1", reference: "778" });
  });

  it("can't take out more than the balance or the branch share", () => {
    const base = { amount: "30", direction: "out" as const, branch_id: "b1", reason: "Correction" };

    expect(adjustProblems(base, "25.0000", "25.0000")).toEqual({ amount: "errors.overBalance" });
    expect(adjustProblems({ ...base, amount: "20" }, "25.0000", "10.0000")).toEqual({ amount: "errors.overBranch" });
    expect(adjustProblems({ ...base, amount: "10", reason: "x" }, "25", "10")).toEqual({ reason: "errors.tooShort" });
    expect(adjustProblems({ ...base, direction: "in", amount: "999" }, "0", null)).toEqual({});
  });

  it("compares money exactly", () => {
    expect(moneyUnits("12.3456")).toBe(123456n);
    expect(moneyUnits("-1.5")).toBe(-15000n);
  });

  it("knows in and out", () => {
    expect(txDirection("spend", "5")).toBe("out");
    expect(txDirection("topup", "5")).toBe("in");
    expect(txDirection("reversal", "-5")).toBe("out");
  });
});

describe("VIP", () => {
  const tiers = [
    { id: "a", priority: 1, min_spend_threshold: "100.0000", min_visit_count: 5, is_active: true },
    { id: "b", priority: 2, min_spend_threshold: "500.0000", min_visit_count: 10, is_active: true },
  ];

  it("keeps the ladder harder at the top", () => {
    expect(ladderProblem(tiers, { priority: 2, min_spend_threshold: 900, min_visit_count: 20 })).toBe("priorityTaken");
    expect(ladderProblem(tiers, { priority: 3, min_spend_threshold: 900, min_visit_count: 20 })).toBeNull();
    expect(ladderProblem(tiers, { priority: 3, min_spend_threshold: 400, min_visit_count: 20 })).toBe("overlap");
    expect(ladderProblem(tiers, { id: "b", priority: 2, min_spend_threshold: 100, min_visit_count: 5 })).toBe("overlap");
  });

  it("sends amounts as numbers", () => {
    expect(tierBody({ name: " Gold ", min_spend_threshold: "250.5", min_visit_count: "4", evaluation_window_days: "365", demotion_grace_days: "30", priority: "2" })).toEqual({
      name: "Gold",
      min_spend_threshold: 250.5,
      min_visit_count: 4,
      evaluation_window_days: 365,
      demotion_grace_days: 30,
      priority: 2,
    });
  });

  it("caps percentages at 100", () => {
    expect(policyProblems({ discount_type: "percentage", discount_value: "120", max_discount_amount: "", scope: "whole_order", stackable: false })).toEqual({ discount_value: "errors.percent" });
    expect(policyProblems({ discount_type: "amount", discount_value: "120", max_discount_amount: "", scope: "whole_order", stackable: false })).toEqual({});
  });
});

describe("segment rule builder", () => {
  it("keeps only filled rules", () => {
    expect(rulesFromValues(EMPTY_RULES)).toEqual({});
    expect(rulesFromValues({ ...EMPTY_RULES, min_spend: "50", min_visits: "3", health: ["at_risk"], has_allergy: "no" })).toEqual({ min_spend: 50, min_visits: 3, health: ["at_risk"], has_allergy: false });
  });

  it("round-trips saved rules", () => {
    const rules = { max_spend: 200, branch_id: "b1", vip_tier_ids: ["t1"], has_allergy: true, last_order_within_days: 30 };

    expect(rulesFromValues(valuesFromRules(rules))).toEqual(rules);
  });

  it("catches impossible combinations", () => {
    expect(rulesProblems({ ...EMPTY_RULES, min_spend: "100", max_spend: "50" })).toEqual({ max_spend: "errors.minOverMax" });
    expect(rulesProblems({ ...EMPTY_RULES, min_visits: "9", max_visits: "2" })).toEqual({ max_visits: "errors.minOverMax" });
    expect(rulesProblems({ ...EMPTY_RULES, last_order_within_days: "30", last_order_older_than_days: "60" })).toEqual({ last_order_older_than_days: "errors.daysClash" });
    expect(rulesProblems({ ...EMPTY_RULES, last_order_within_days: "0" })).toEqual({ last_order_within_days: "errors.number" });
  });

  it("patches a segment with only what changed", () => {
    const before = { name: "Lapsed", description: null, rules: { min_spend: 10, health: ["churned" as const] }, is_active: true };

    expect(segmentPatch({ name: "Lapsed", description: "", rules: { health: ["churned"], min_spend: 10 }, is_active: true }, before)).toEqual({});
    expect(segmentPatch({ name: "Lapsed", description: "", rules: { min_spend: 20 }, is_active: false }, before)).toEqual({ rules: { min_spend: 20 }, is_active: false });
  });
});

describe("merge", () => {
  it("needs another customer and a reason", () => {
    expect(mergeProblems("a", "", "")).toEqual({ duplicate: "errors.duplicate", reason: "errors.required" });
    expect(mergeProblems("a", "a", "same person")).toEqual({ duplicate: "errors.sameCustomer" });
    expect(mergeProblems("a", "b", "same person")).toEqual({});
  });
});

describe("DSAR status flow", () => {
  it("offers the next steps", () => {
    expect(dsarActions("open", true)).toEqual(["start", "complete", "reject"]);
    expect(dsarActions("in_progress", true)).toEqual(["complete", "reject"]);
    expect(dsarActions("completed", true)).toEqual([]);
    expect(dsarActions("rejected", true)).toEqual([]);
    expect(dsarActions("open", false)).toEqual([]);
  });

  it("flags late and soon", () => {
    const now = new Date("2026-11-09T10:00:00Z");

    expect(dsarDue("2026-11-01T00:00:00Z", "open", now)).toBe("overdue");
    expect(dsarDue("2026-11-12T00:00:00Z", "in_progress", now)).toBe("soon");
    expect(dsarDue("2026-12-09T00:00:00Z", "open", now)).toBe("ok");
    expect(dsarDue("2026-11-01T00:00:00Z", "completed", now)).toBeNull();
  });

  it("needs fields to rectify", () => {
    expect(dsarCompleteBody("access", { name: "", email: "", dob: "" })).toEqual({});
    expect(dsarCompleteBody("rectify", { name: "", email: "", dob: "" })).toBeNull();
    expect(dsarCompleteBody("rectify", { name: " Sara ", email: "", dob: "" })).toEqual({ fields: { name: "Sara" } });
  });

  it("reads why erasing was blocked", () => {
    expect(eraseBlockers({ blockers: ["open_order", "wallet_balance", "on_account_history"] })).toEqual(["open_order", "wallet_balance"]);
    expect(eraseBlockers({ blockers: [{ code: "wallet" }, "x"] })).toEqual(["wallet_balance", "other"]);
    expect(eraseBlockers({})).toEqual([]);
  });

  it("names the package file", () => {
    expect(dsarFileName("Sara Khaled", "access", "2026-11-09")).toBe("Sara-Khaled-access-2026-11-09.json");
    expect(dsarFileName(null, "portability", "2026-11-09")).toBe("customer-portability-2026-11-09.json");
  });
});

describe("settings", () => {
  const before: SettingsValues = { retention_months: "36", auto_anonymize: false, consent_version: "v1", consent_text: "", health_active_days: "30", health_regular_days: "60", health_at_risk_days: "90" };

  it("keeps active < regular < at risk", () => {
    expect(healthOrderProblem("30", "60", "90")).toBeNull();
    expect(healthOrderProblem("60", "60", "90")).toBe("errors.healthOrder");
    expect(settingsProblems({ ...before, health_at_risk_days: "45" })).toEqual({ health_at_risk_days: "errors.healthOrder" });
    expect(settingsProblems({ ...before, consent_text: "too short" })).toEqual({ consent_text: "errors.tooShort" });
  });

  it("puts only what changed", () => {
    expect(settingsBody(before, before)).toEqual({});
    expect(settingsBody({ ...before, retention_months: "24", auto_anonymize: true }, before)).toEqual({ retention_months: 24, auto_anonymize: true });
  });
});

it("toggles selected ids", () => {
  expect(toggleId(["a"], "b")).toEqual(["a", "b"]);
  expect(toggleId(["a", "b"], "a")).toEqual(["b"]);
});

describe("X1 CRM additions", () => {
  it("reads the cashier's consent text", () => {
    expect(readConsentInfo({ consent_text: " Hi ", consent_version: "v2" })).toEqual({ text: "Hi", version: "v2" });
    expect(readConsentInfo({ text: "T", version: 3 })).toEqual({ text: "T", version: "3" });
    expect(readConsentInfo(null)).toEqual({ text: null, version: null });
  });

  it("reads an audit row without values", () => {
    const row = readAuditRow({ id: "a1", action: "customer.update", actor_name: "Sara", created_at: "2026-11-10T10:00:00Z", changes: { name: ["a", "b"], updated_at: 1 }, after: { email: "x" } }, 0);

    expect(row).toMatchObject({ id: "a1", action: "customer.update", actor: "Sara", fields: ["name", "email"] });
    expect(readAuditRow({ event: "x", actor: { name: "Ali" }, changed_fields: [{ field: "phone" }] }, 4)).toMatchObject({ id: "row-4", action: "x", actor: "Ali", fields: ["phone"] });
    expect(humanizeCode("customer.phone_changed")).toBe("Customer phone changed");
    expect(auditKey("customer.update")).toBe("customer_update");
  });

  it("patches only what changed on a preference", () => {
    const before = { preference_type: "allergy" as const, value: "Nuts", severity: "mild" as const, notes: "x" };

    expect(preferencePatch(before, before)).toEqual({});
    expect(preferencePatch({ ...before, value: " Peanuts ", severity: "severe", notes: "" }, before)).toEqual({ value: "Peanuts", severity: "severe", notes: null });
    expect(preferencePatch({ ...before, preference_type: "dietary", severity: "severe" }, { ...before, preference_type: "dietary" })).toEqual({});
  });

  it("ignores the edited row when checking duplicates", () => {
    const rows = [{ id: "1", preference_type: "allergy", value: "Nuts" }];

    expect(isDuplicatePreference(rows, { preference_type: "allergy", value: "nuts" })).toBe(true);
    expect(isDuplicatePreference(rows, { preference_type: "allergy", value: "nuts" }, "1")).toBe(false);
  });

  it("follows the currency's decimals in the wallet", () => {
    expect(walletDecimals(3)).toBe(3);
    expect(walletDecimals(null)).toBe(4);
    expect(walletDecimals("2")).toBe(2);
    expect(topupProblems({ amount: "1.2345", method: "card", branch_id: "b", terminal_id: "", reference: "" }, 3).amount).toBe("errors.precision");
    expect(adjustProblems({ amount: "1.25", direction: "in", branch_id: "b", reason: "fixing it" }, "10", "10", 2).amount).toBeUndefined();
  });
});
