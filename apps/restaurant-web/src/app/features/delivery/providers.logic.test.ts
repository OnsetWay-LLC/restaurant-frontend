import { describe, expect, it } from "vitest";

import {
  canDeleteTerms,
  feePolicySchema,
  feePolicyValues,
  mapProvider,
  parseWarning,
  providerFormSchema,
  providerFormValues,
  ruleFormSchema,
  ruleFormValues,
  termsFormSchema,
  termsFormValues,
  termsState,
  toFeePolicyBody,
  toProviderBody,
  toRuleBody,
  toTermsBody,
} from "./providers/providers-logic";

import type { Terms } from "./providers/providers.types";

const TODAY = "2026-10-29";

const terms = (id: string, from: string, to: string | null = null): Terms => ({
  id,
  cycle: "weekly",
  graceDays: 3,
  collection: "provider_collects",
  taxTreatment: "taxable",
  taxRate: 16,
  priceTolerance: 0.01,
  from,
  to,
  notes: null,
});

describe("delivery companies (DLV §4)", () => {
  it("keys come only as their last 4; the code goes in capitals and only when created", () => {
    const provider = mapProvider({
      id: "p",
      code: "TLB",
      name: "Talabat",
      provider_type: "marketplace",
      integration_mode: "webhook",
      tax_number: null,
      contact: null,
      receivable_account_id: null,
      commission_expense_account_id: null,
      credentials: { api_key: "••••••9d4e", webhook_secret: null, rotated_at: null },
      branches: [{ branch_id: "b1", branch_name: "Abdoun", currency_code: "JOD", external_store_id: "STORE-77", is_active: true }],
      current_terms: null,
      notes: null,
      is_active: true,
      archived_at: null,
    });

    expect([provider.apiKeyMask, provider.webhookSecretMask, provider.branches[0]?.storeId]).toEqual(["••••••9d4e", null, "STORE-77"]);

    const values = { ...providerFormValues(null), code: "tlb", name: "Talabat" };

    expect(providerFormSchema.safeParse(values).success).toBe(true);
    expect(providerFormSchema.safeParse({ ...values, code: "TL B" }).success).toBe(false);
    expect(providerFormSchema.safeParse({ ...values, contactEmail: "x@" }).success).toBe(false);
    expect(toProviderBody(values, false)).toMatchObject({ code: "TLB", receivable_account_id: null, contact: { name: null, phone: null, email: null } });
    expect(toProviderBody(values, true)).not.toHaveProperty("code");
  });

  it("terms: a timeline; only the latest, not yet started, can be deleted", () => {
    const list = [terms("old", "2026-08-01", "2026-10-31"), terms("next", "2026-11-01")];

    expect(termsState(list[0]!, TODAY)).toBe("current");
    expect(termsState(list[1]!, TODAY)).toBe("scheduled");
    expect(canDeleteTerms(list, list[1]!, TODAY)).toBe(true);
    expect(canDeleteTerms(list, list[0]!, TODAY)).toBe(false);
  });

  it("new terms start after the latest; an exempt commission sends no rate", () => {
    const schema = termsFormSchema("2026-11-01");
    const values = termsFormValues(terms("t", "2026-11-01"), TODAY);

    expect(schema.safeParse(values).success).toBe(false);
    expect(schema.safeParse({ ...values, from: "2026-12-01" }).success).toBe(true);
    expect(toTermsBody({ ...values, from: "2026-12-01", taxTreatment: "exempt" })).toMatchObject({ commission_tax_rate: null, settlement_grace_days: 3 });
  });
});

describe("commissions and fees (DLV §5)", () => {
  it("each calculation needs its own fields; the scope goes only when created", () => {
    const base = ruleFormValues(null, TODAY);

    expect(ruleFormSchema.safeParse({ ...base, ratePercent: "20" }).success).toBe(true);
    expect(ruleFormSchema.safeParse({ ...base, calcType: "hybrid", ratePercent: "10" }).success).toBe(false);
    expect(ruleFormSchema.safeParse({ ...base, scopeType: "category", ratePercent: "10" }).success).toBe(false);
    expect(ruleFormSchema.safeParse({ ...base, calcType: "tiered" }).success).toBe(true);
    expect(ruleFormSchema.safeParse({ ...base, calcType: "tiered", tiers: [{ upTo: "10", type: "percent", value: "5" }, { upTo: "5", type: "fixed", value: "1" }, { upTo: "", type: "fixed", value: "1" }] }).success).toBe(false);

    expect(toRuleBody({ ...base, scopeType: "order_type", scopeValue: "pickup", calcType: "hybrid", ratePercent: "10", fixedAmount: "0.25", cap: "1" }, false)).toMatchObject({
      scope_type: "order_type",
      scope_value: "pickup",
      rate_percent: 10,
      fixed_amount: 0.25,
      tiers: null,
      cap_amount: 1,
    });
    expect(toRuleBody({ ...base, ratePercent: "20" }, true)).not.toHaveProperty("scope_type");
  });

  it("a shared fee needs the restaurant's share", () => {
    const base = feePolicyValues(null, TODAY);

    expect(feePolicySchema.safeParse({ ...base, bearer: "shared", share: "" }).success).toBe(false);
    expect(feePolicySchema.safeParse({ ...base, bearer: "shared", share: "50" }).success).toBe(true);
    expect(toFeePolicyBody({ ...base, feeType: "promo_discount", bearer: "shared", share: "50", campaignCode: "ramadan" }, false)).toMatchObject({
      fee_type: "promo_discount",
      campaign_code: "RAMADAN",
      restaurant_share_percent: 50,
    });
  });

  it("simulator warnings read as words", () => {
    expect(parseWarning("NO_RULE_LINE_3")).toEqual({ kind: "noRule", line: 3 });
    expect(parseWarning("NO_FEE_POLICY_SERVICE_FEE")).toEqual({ kind: "noPolicy", fee: "service_fee" });
  });
});
