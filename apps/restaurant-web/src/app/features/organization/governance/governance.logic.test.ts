import {
  describe,
  expect,
  it,
} from "vitest";

import {
  accountRequestActions,
  accountRequestBody,
  accountRequestProblems,
  activationProblems,
  activationRequest,
  allowedParents,
  costCenterBody,
  costCenterProblems,
  depthOf,
  emptyAccountRequest,
  emptyPolicy,
  flattenTree,
  icActions,
  icBody,
  icCurrencyOf,
  icProblems,
  localName,
  moduleLabel,
  overrideActions,
  overrideBody,
  overrideProblems,
  pageOf,
  parentWithin,
  parsePolicyValue,
  policyBody,
  policyProblems,
  policyValueText,
  restructureMode,
  restructureProblems,
  ruleMatrix,
  runBody,
  runProblems,
  settingsBody,
  settingsProblems,
  settingsValues,
  similarAccountsOf,
  statementSections,
  subtreeOf,
  taxIdentityBody,
  taxIdentityProblems,
  toggleRule,
} from "./governance.logic";

describe("reading replies", () => {
  it("reads items and total", () => {
    expect(pageOf({ items: [{ id: "a" }], total: 7 })).toEqual({ items: [{ id: "a" }], total: 7 });
    expect(pageOf([{ id: "a" }]).total).toBe(1);
  });

  it("picks the name in the reader's language", () => {
    expect(localName({ name_ar: "مطبخ", name_en: "Kitchen" }, "ar")).toBe("مطبخ");
    expect(localName({ name_ar: "مطبخ", name_en: "Kitchen" }, "en")).toBe("Kitchen");
    expect(localName({ name_ar: "مطبخ" }, "fr")).toBe("مطبخ");
    expect(localName(null, "en")).toBe("—");
  });

  it("labels module codes by name", () => {
    const modules = [{ code: "POS", name_ar: "نقاط البيع", name_en: "Point of sale" }];

    expect(moduleLabel(modules, "POS", "ar")).toBe("نقاط البيع");
    expect(moduleLabel(modules, "HRM", "en")).toBe("HRM");
  });
});

describe("account requests", () => {
  it("validates required fields", () => {
    expect(Object.keys(accountRequestProblems(emptyAccountRequest()))).toEqual(["requesting_branch_id", "proposed_parent_account_id", "proposed_name_ar", "purpose"]);
  });

  it("builds the body without empty optionals", () => {
    const body = accountRequestBody({ ...emptyAccountRequest("b1"), proposed_parent_account_id: "p1", proposed_name_ar: " صندوق ", purpose: "cash box" });

    expect(body).toMatchObject({ requesting_branch_id: "b1", proposed_name_ar: "صندوق", proposed_name_en: undefined, proposed_normal_balance: undefined });
  });

  it("only pending requests take actions", () => {
    expect(accountRequestActions("pending_approval")).toEqual({ approve: true, reject: true, cancel: true });
    expect(accountRequestActions("approved").approve).toBe(false);
  });

  it("lists similar accounts by name", () => {
    expect(similarAccountsOf({ similar_accounts: [{ code: "1101", name_ar: "صندوق", name_en: "Cash" }] }, "en")).toEqual(["1101 · Cash"]);
    expect(similarAccountsOf(undefined, "en")).toEqual([]);
  });
});

describe("policies", () => {
  it("parses values by type", () => {
    expect(parsePolicyValue("number", "12.5")).toEqual({ ok: true, value: 12.5 });
    expect(parsePolicyValue("percent", "120").ok).toBe(false);
    expect(parsePolicyValue("money", "5")).toEqual({ ok: true, value: "5.0000" });
    expect(parsePolicyValue("boolean", "true")).toEqual({ ok: true, value: true });
    expect(parsePolicyValue("json", "{\"a\":1}")).toEqual({ ok: true, value: { a: 1 } });
    expect(parsePolicyValue("json", "{bad").ok).toBe(false);
    expect(parsePolicyValue("string", "  ").ok).toBe(false);
  });

  it("shows stored values as text", () => {
    expect(policyValueText("json", { a: 1 })).toContain("\"a\": 1");
    expect(policyValueText("boolean", false)).toBe("false");
    expect(policyValueText("number", null)).toBe("");
  });

  it("checks the key on create only", () => {
    expect(policyProblems({ ...emptyPolicy(), policy_key: "Bad Key", value: "1" }, true).policy_key).toBe("errors.policyKey");
    expect(policyProblems({ ...emptyPolicy(), policy_key: "", value: "1" }, false).policy_key).toBeUndefined();
  });

  it("sends a new version without the key", () => {
    const body = policyBody({ ...emptyPolicy(), policy_type: "percent", value: "15", reason: "market" }, false);

    expect(body).toEqual({ value: 15, effective_from: undefined, description: undefined, reason: "market" });
  });

  it("override actions follow the status", () => {
    expect(overrideActions("pending")).toEqual({ approve: true, reject: true, end: false, extend: false });
    expect(overrideActions("approved")).toEqual({ approve: false, reject: false, end: true, extend: true });
  });

  it("validates and builds an override", () => {
    const values = { branch_id: "b", override_value: "10", reason: "promo", effective_from: "2026-11-10", expires_at: "2026-11-01", include_descendants: true };

    expect(overrideProblems(values, "number").expires_at).toBe("errors.rangeOrder");
    expect(overrideBody({ ...values, expires_at: "" }, "number")).toMatchObject({ override_value: 10, expires_at: undefined, include_descendants: true });
  });
});

describe("trees", () => {
  const nested = [{ id: "a", parent_cost_center_id: null, children: [{ id: "b", children: [{ id: "c" }] }] }];
  const flat = flattenTree(nested as never[], "parent_cost_center_id" as never) as { id: string; parent_cost_center_id: string | null }[];
  const parents = parentWithin(flat, (row) => row.parent_cost_center_id);

  it("flattens nested replies", () => {
    expect(flat.map((row) => [row.id, row.parent_cost_center_id])).toEqual([["a", null], ["b", "a"], ["c", "b"]]);
  });

  it("measures depth and subtrees", () => {
    expect(depthOf(parents, "c")).toBe(3);
    expect([...subtreeOf(parents, "b")]).toEqual(["b", "c"]);
  });

  it("never offers its own subtree or too-deep parents", () => {
    expect(allowedParents(flat, parents, "b", 8).map((row) => row.id)).toEqual(["a"]);
    expect(allowedParents(flat, parents, null, 3).map((row) => row.id)).toEqual(["a", "b"]);
  });

  it("treats unknown parents as roots", () => {
    const map = parentWithin([{ id: "x", p: "gone" }], (row) => row.p);

    expect(map.get("x")).toBeNull();
  });
});

describe("cost centers", () => {
  it("validates", () => {
    expect(costCenterProblems({ branch_id: "", parent_cost_center_id: "", name_ar: "", name_en: "", description: "" })).toEqual({ branch_id: "errors.branchRequired", name_ar: "errors.nameRequired" });
  });

  it("creates with a hidden code and patches only changes", () => {
    const values = { branch_id: "b", parent_cost_center_id: "", name_ar: "مطبخ", name_en: "", description: "" };

    expect(costCenterBody(values, null, "KITCHEN")).toMatchObject({ code: "KITCHEN", parent_cost_center_id: undefined });
    expect(costCenterBody({ ...values, name_en: "Kitchen" }, { name_ar: "مطبخ", name_en: null, description: null, parent_cost_center_id: null }, "x")).toEqual({ name_en: "Kitchen" });
  });
});

describe("intercompany", () => {
  const values = { from_branch_id: "a", to_branch_id: "a", amount: "0", transaction_type: "", from_account_id: "", to_account_id: "", entry_date: "", description: "" };

  it("validates", () => {
    expect(icProblems(values)).toMatchObject({ to_branch_id: "errors.sameBranch", amount: "errors.amount", transaction_type: "errors.typeRequired" });
  });

  it("sends 4-decimal amounts", () => {
    expect(icBody({ ...values, to_branch_id: "b", amount: "12.5", transaction_type: "cash_transfer" }, "JOD")).toMatchObject({ amount: "12.5000", currency_code: "JOD" });
  });

  it("actions follow status", () => {
    expect(icActions("failed")).toEqual({ reverse: false, retry: true });
    expect(icActions("posted")).toEqual({ reverse: true, retry: false });
  });

  it("flags currency mismatch", () => {
    expect(icCurrencyOf({ currencyCode: "JOD" }, { currencyCode: "USD" }).mismatch).toBe(true);
    expect(icCurrencyOf({ currencyCode: "JOD" }, undefined)).toEqual({ currency: "JOD", mismatch: false });
  });
});

describe("consolidation", () => {
  it("validates the period", () => {
    expect(runProblems({ period_start: "2026-10-31", period_end: "2026-10-01", mode: "draft", branch_ids: [], root_branch_id: "", notes: "" }).period_end).toBe("errors.rangeOrder");
  });

  it("adds confirm_new_version on retry only", () => {
    const values = { period_start: "2026-10-01", period_end: "2026-10-31", mode: "posted" as const, branch_ids: [], root_branch_id: "", notes: "" };

    expect(runBody(values).confirm_new_version).toBeUndefined();
    expect(runBody(values, true).confirm_new_version).toBe(true);
  });

  it("sends the ownership scope only without picked branches (O1 §3)", () => {
    const values = { period_start: "2026-10-01", period_end: "2026-10-31", mode: "draft" as const, branch_ids: [] as string[], root_branch_id: "", notes: "" };

    expect(runBody(values).ownership_scope).toBe("owned");
    expect(runBody({ ...values, ownership_scope: "franchise" }).ownership_scope).toBe("franchise");
    expect(runBody({ ...values, branch_ids: ["b1"], ownership_scope: "all" }).ownership_scope).toBeUndefined();
  });

  it("groups statement rows and marks memos", () => {
    const sections = statementSections({ balance_sheet: [{ account_code: "1101", account_name: "Cash", amount: "10.0000", row_type: "balance_memo" }], income_statement: [] }, "en");

    expect(sections[0]).toMatchObject({ key: "balance_sheet", rows: [{ label: "1101 · Cash", amount: "10.0000", memo: true }] });
    expect(statementSections([{ section: "is", name: "Sales", amount: 5 }], "en")[0]).toMatchObject({ key: "is", rows: [{ label: "Sales", amount: "5" }] });
  });
});

describe("activations", () => {
  it("validates", () => {
    expect(activationProblems({ branch_ids: [], module_codes: [], activated_from: "", activated_to: "", notes: "" })).toMatchObject({ branch_ids: "errors.branchRequired", module_codes: "errors.moduleRequired", activated_from: "errors.dayRequired" });
  });

  it("uses bulk only for more than one pair", () => {
    expect(activationRequest({ branch_ids: ["a"], module_codes: ["POS"], activated_from: "2026-11-10", activated_to: "", notes: "x" })).toEqual({ bulk: false, body: { branch_id: "a", module_code: "POS", activated_from: "2026-11-10", activated_to: undefined, notes: "x" } });
    expect(activationRequest({ branch_ids: ["a", "b"], module_codes: ["POS"], activated_from: "2026-11-10", activated_to: "", notes: "x" }).bulk).toBe(true);
  });
});

describe("hierarchy", () => {
  it("rejects past dates and knows scheduling", () => {
    expect(restructureProblems({ new_parent_branch_id: "p", effective_date: "2026-11-01", reason: "" }, "2026-11-10").effective_date).toBe("errors.pastDay");
    expect(restructureMode("2026-11-10", "2026-11-10")).toBe("now");
    expect(restructureMode("2026-12-01", "2026-11-10")).toBe("scheduled");
  });

  it("builds and toggles the rule matrix", () => {
    const matrix = ruleMatrix([{ parent_contract_type: "a", child_contract_type: "b", is_allowed: true }], ["a", "b"]);

    expect(matrix).toHaveLength(4);
    expect(toggleRule(matrix, "a", "b").find((rule) => rule.child_contract_type === "b" && rule.parent_contract_type === "a")?.is_allowed).toBe(false);
  });
});

describe("tax identities", () => {
  const values = { legal_name: "Co", tax_registration_no: "123", commercial_registration_no: "", country_code: "jo", valid_from: "2026-01-01", valid_to: "" };

  it("validates", () => {
    expect(taxIdentityProblems(values, true)).toEqual({});
    expect(taxIdentityProblems({ ...values, country_code: "J" }, true).country_code).toBe("errors.countryRequired");
  });

  it("creates upper-case country and patches only name / end", () => {
    expect(taxIdentityBody(values, null)).toMatchObject({ country_code: "JO", commercial_registration_no: undefined });
    expect(taxIdentityBody({ ...values, valid_to: "2026-12-31" }, { legal_name: "Co", valid_to: null })).toEqual({ valid_to: "2026-12-31" });
  });
});

describe("settings", () => {
  it("validates and sends only changes", () => {
    const before = settingsValues({ enforce_activation: false, ic_reconcile_day: 5, ic_variance_tolerance: "1.0000" });

    expect(settingsProblems({ ...before, ic_reconcile_day: "31" }).ic_reconcile_day).toBe("errors.reconcileDay");
    expect(settingsBody({ ...before, enforce_activation: true, ic_variance_tolerance: "2" }, before)).toEqual({ enforce_activation: true, ic_variance_tolerance: "2.0000" });
  });
});

describe("hierarchy rows", () => {
  it("reads nested branch_id trees", async () => {
    const { hierarchyRows } = await import("./governance.logic");

    expect(hierarchyRows([{ branch_id: "h", is_head_office: true, children: [{ branch_id: "b", name: "B" }] }])).toEqual([
      { id: "h", parentId: null, name: null, isHeadOffice: true, contractType: null },
      { id: "b", parentId: "h", name: "B", isHeadOffice: false, contractType: null },
    ]);
  });
});
