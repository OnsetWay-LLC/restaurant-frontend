import {
  describe,
  expect,
  it,
} from "vitest";

import {
  amountProblem,
  cardLabel,
  configBlocker,
  configBody,
  configProblems,
  configResetsTest,
  configValues,
  connectorBody,
  connectorProblems,
  connectorValues,
  credentialFieldNames,
  credentialFieldsFor,
  credentialProblems,
  endpointBody,
  endpointProblems,
  endpointValues,
  feeBody,
  feeProblems,
  feeValues,
  formatAmount,
  intentActions,
  isPaid,
  itemConfigBody,
  itemConfigProblems,
  itemConfigValues,
  makeCode,
  manualReadingProblems,
  mappingProblem,
  pagedOf,
  parseJson,
  periodProblem,
  readingWeight,
  reconCounts,
  reconPeriod,
  refundBody,
  refundable,
  scaleBody,
  scaleProblems,
  scaleValues,
  statusesOf,
  stringMapProblem,
  weightProblem,
} from "./payments.logic";

import type {
  PaymentIntent,
  ProviderConfig,
  Reconciliation,
} from "./payments-types";

const intent = (patch: Partial<PaymentIntent>): PaymentIntent => ({
  id: "i1",
  config_id: "c1",
  provider_code: "mock",
  branch_id: null,
  source_type: "manual",
  source_id: null,
  terminal_id: null,
  customer_id: null,
  amount: "10.0000",
  currency: "JOD",
  capture_method: "automatic",
  status: "succeeded",
  amount_captured: "10.0000",
  amount_refunded: "0.0000",
  fee_amount: null,
  fee_estimated: false,
  card_brand: "visa",
  card_last4: "4242",
  auth_code: null,
  receipt_url: null,
  last_error_code: null,
  last_error_message: null,
  description: null,
  created_by: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: null,
  authorized_at: null,
  captured_at: null,
  canceled_at: null,
  ...patch,
});

const config = (patch: Partial<ProviderConfig>): ProviderConfig => ({
  id: "c1",
  provider_code: "stripe",
  display_name: "Stripe",
  branch_id: null,
  mode: "test",
  default_currency: "JOD",
  capture_method: "automatic",
  has_secret_key: false,
  secret_key_hint: null,
  has_webhook_secret: false,
  webhook_path: null,
  last_test_ok: null,
  last_test_at: null,
  last_test_message: null,
  ...patch,
});

describe("money", () => {
  it("validates amounts with JOD precision and a maximum", () => {
    expect(amountProblem("")).toBe("errors.amountRequired");
    expect(amountProblem("", { required: false })).toBeNull();
    expect(amountProblem("abc")).toBe("errors.amountInvalid");
    expect(amountProblem("0")).toBe("errors.amountPositive");
    expect(amountProblem("1.005", { currency: "JOD" })).toBe("errors.amountPrecision");
    expect(amountProblem("1.01", { currency: "JOD" })).toBeNull();
    expect(amountProblem("1.005", { currency: "USD" })).toBeNull();
    expect(amountProblem("11", { max: "10.0000" })).toBe("errors.amountTooHigh");
    expect(amountProblem("10,0", { max: "10.0000" })).toBeNull();
  });

  it("formats with the currency code", () => {
    expect(formatAmount("12.5000", "JOD", "en")).toBe("12.500 JOD");
    expect(formatAmount(null, "JOD", "en")).toBe("—");
  });

  it("reads paged replies", () => {
    expect(pagedOf({ items: [1, 2], total: 9 })).toEqual({ items: [1, 2], total: 9 });
    expect(pagedOf([1])).toEqual({ items: [1], total: 1 });
  });
});

describe("intents", () => {
  it("treats only succeeded as paid", () => {
    expect(isPaid("succeeded")).toBe(true);
    expect(isPaid("authorized")).toBe(false);
  });

  it("offers the right actions", () => {
    const all = { manage: true, refund: true };

    expect(intentActions(intent({ status: "authorized", capture_method: "manual" }), all)).toEqual(["capture", "cancel"]);
    expect(intentActions(intent({}), all)).toEqual(["refund"]);
    expect(intentActions(intent({ amount_refunded: "10.0000" }), all)).toEqual([]);
    expect(intentActions(intent({ status: "requires_action" }), { manage: false, refund: true })).toEqual([]);
    expect(intentActions(intent({ status: "failed" }), all)).toEqual([]);
  });

  it("computes what is left to refund", () => {
    expect(refundable(intent({ amount_refunded: "2.5000" }))).toBe("7.5000");
  });

  it("labels the card without the number", () => {
    expect(cardLabel("visa", "4242")).toBe("Visa •••• 4242");
    expect(cardLabel(null, null)).toBeNull();
    expect(cardLabel("american_express", null)).toBe("American express");
  });

  it("builds the refund body, keeping the key", () => {
    expect(refundBody({ amount: "10", reason: "", note: " " }, "key-12345", "10.0000")).toEqual({ idempotency_key: "key-12345" });
    expect(refundBody({ amount: "2,5", reason: "duplicate", note: "x" }, "key-12345", "10.0000")).toEqual({ idempotency_key: "key-12345", amount: "2.5", reason: "duplicate", note: "x" });
  });
});

describe("provider configs", () => {
  it("normalizes credential fields", () => {
    expect(credentialFieldNames(["secret_key", { name: "webhook_secret" }, { key: "publishable_key" }, 3])).toEqual(["secret_key", "webhook_secret", "publishable_key"]);
    expect(credentialFieldNames(null)).toEqual([]);
  });

  it("knows why a provider can't be enabled", () => {
    expect(configBlocker(config({ provider_code: "mock" }))).toBeNull();
    expect(configBlocker(config({}))).toBe("keys");
    expect(configBlocker(config({ has_secret_key: true }))).toBe("test");
    expect(configBlocker(config({ has_secret_key: true, last_test_ok: true }))).toBeNull();
  });

  it("validates and never echoes empty secrets", () => {
    const values = { ...configValues(null), provider_code: "stripe", display_name: " Main ", default_currency: "JOD", secret_key: "sk_test_1" };

    expect(configProblems({ ...values, default_currency: "jo" }, ["secret_key"])).toEqual({ default_currency: "errors.currencyInvalid" });
    expect(configProblems({ ...values, webhook_secret: "x" }, ["secret_key"])).toEqual({ webhook_secret: "errors.secretNotUsed" });
    expect(configBody(values, null)).toEqual({ provider_code: "stripe", display_name: "Main", mode: "test", default_currency: "JOD", capture_method: "automatic", secret_key: "sk_test_1" });

    const row = config({ has_secret_key: true });
    const edit = configBody({ ...configValues(row), display_name: "New" }, row);

    expect(edit).toEqual({ display_name: "New" });
    expect(configResetsTest(edit)).toBe(false);
    expect(configResetsTest(configBody({ ...configValues(row), mode: "live" }, row))).toBe(true);
  });

  it("validates fees", () => {
    const values = { ...feeValues(null), provider_code: "stripe", percent: "2.9", fixed_amount: "0,3" };

    expect(feeProblems(values)).toEqual({});
    expect(feeProblems({ ...values, percent: "120" })).toEqual({ percent: "errors.percentInvalid" });
    expect(feeBody(values)).toEqual({ provider_code: "stripe", method_type: null, currency: null, percent: "2.9", fixed_amount: "0.3", is_active: true });
  });
});

describe("reconciliation", () => {
  it("checks the period", () => {
    expect(periodProblem("", "2026-11-01")).toBe("errors.periodRequired");
    expect(periodProblem("2026-11-02", "2026-11-01")).toBe("errors.periodOrder");
    expect(periodProblem("2026-11-01", "2026-11-01")).toBeNull();
  });

  it("reads period and counters wherever they are", () => {
    const row = { id: "r", config_id: "c", period_from: "2026-11-01", to: "2026-11-30", counts: { matched: 3 }, amount_mismatch_count: 1, missing_at_provider: [intent({})] } as Reconciliation;

    expect(reconPeriod(row)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(reconCounts(row)).toMatchObject({ matched: 3, amount_mismatch: 1, missing_local: 0, missing_at_provider: 1 });
  });
});

describe("connectors", () => {
  it("lists credential fields per auth type", () => {
    expect(credentialFieldsFor("basic")).toEqual(["username", "password"]);
    expect(credentialFieldsFor("none")).toEqual([]);
    expect(credentialProblems(["api_key"], { api_key: " " })).toBe("errors.credentialsAll");
    expect(credentialProblems(["api_key"], { api_key: "k" })).toBeNull();
  });

  it("makes codes from names", () => {
    expect(makeCode("My Shop API!", "ab12", "cnx")).toBe("my-shop-api-ab12");
    expect(makeCode("واجهة", "ab12", "cnx")).toBe("cnx-ab12");
  });

  it("validates JSON boxes", () => {
    expect(parseJson("", "object")).toEqual({ value: undefined, problem: null });
    expect(parseJson("{", "object").problem).toBe("errors.jsonInvalid");
    expect(parseJson("[]", "object").problem).toBe("errors.jsonObject");
    expect(parseJson("{}", "array").problem).toBe("errors.jsonArray");
    expect(parseJson("3", "objectOrArray").problem).toBe("errors.jsonObjectOrArray");
    expect(stringMapProblem("{\"a\": {\"b\": 1}}")).toBe("errors.jsonFlat");
    expect(stringMapProblem("{\"X-Id\": \"{{input.id}}\"}")).toBeNull();
  });

  it("validates mapping rules", () => {
    expect(mappingProblem("[{\"to\": \"order.no\", \"from\": \"number\", \"transform\": \"string\"}]")).toBeNull();
    expect(mappingProblem("[{\"from\": \"x\"}]")).toBe("errors.mappingTo");
    expect(mappingProblem("[{\"to\": \"x\"}]")).toBe("errors.mappingSource");
    expect(mappingProblem("[{\"to\": \"x\", \"value\": 1, \"transform\": \"wow\"}]")).toBe("errors.mappingTransform");
    expect(mappingProblem("[{\"to\": \"x\", \"default\": 1, \"required\": \"yes\"}]")).toBe("errors.mappingRequired");
    expect(mappingProblem("[1]")).toBe("errors.mappingRule");
  });

  it("validates and builds a connector", () => {
    const values = { ...connectorValues(null), name: "Shop", base_url: "http://x.com", auth_type: "api_key_header" as const, timeout_ms: "100" };

    expect(connectorProblems(values)).toEqual({ base_url: "errors.urlHttps", header_name: "errors.headerName", timeout_ms: "errors.timeoutRange" });

    const good = { ...values, base_url: "https://api.x.com", header_name: "X-Key", timeout_ms: "5000", default_headers: "{\"Accept\": \"application/json\"}" };

    expect(connectorProblems(good)).toEqual({});
    expect(connectorBody(good, null, "shop-1")).toEqual({
      name: "Shop",
      description: null,
      base_url: "https://api.x.com",
      auth_type: "api_key_header",
      auth_config: { header_name: "X-Key" },
      default_headers: { Accept: "application/json" },
      timeout_ms: 5000,
      code: "shop-1",
    });
  });

  it("validates and builds an endpoint", () => {
    const values = { ...endpointValues(null), name: "Create", method: "POST", path: "/orders/{{input.id}}", body_template: "{\"no\": \"{{mapped.no}}\"}", success_statuses: "200, 201" };

    expect(endpointProblems(values)).toEqual({});
    expect(endpointProblems({ ...values, path: "orders", success_statuses: "abc" })).toEqual({ path: "errors.pathSlash", success_statuses: "errors.statuses" });
    expect(statusesOf("200 201 200")).toEqual([200, 201]);
    expect(endpointBody(values, null, "create-1")).toMatchObject({ method: "POST", body_template: { no: "{{mapped.no}}" }, success_statuses: [200, 201], query_template: null, code: "create-1" });
  });
});

describe("scales", () => {
  it("validates weights", () => {
    expect(weightProblem("")).toBe("errors.weightRequired");
    expect(weightProblem("0")).toBe("errors.weightPositive");
    expect(weightProblem("0", { allowZero: true })).toBeNull();
    expect(weightProblem("0.2")).toBeNull();
    expect(weightProblem("x")).toBe("errors.weightInvalid");
  });

  it("validates and builds a scale", () => {
    const values = { ...scaleValues(null, "b1"), name: "Deli", protocol: "custom_regex" as const };

    expect(scaleProblems(values)).toEqual({ protocol_config: "errors.patternRequired" });
    expect(scaleProblems({ ...values, protocol: "generic_ascii", decimals: "9" })).toEqual({ decimals: "errors.decimalsRange" });
    expect(scaleBody({ ...values, protocol: "generic_ascii" }, null, "deli-1")).toMatchObject({ branch_id: "b1", code: "deli-1", protocol_config: null, unit: "kg" });
  });

  it("checks a manual reading", () => {
    expect(manualReadingProblems({ weight: "1.2", tare: "", reason: "ab" })).toEqual({ reason: "errors.reasonShort" });
    expect(manualReadingProblems({ weight: "", tare: "x", reason: "broken scale" })).toEqual({ weight: "errors.weightRequired", tare: "errors.weightInvalid" });
  });

  it("reads the net weight first", () => {
    expect(readingWeight({ id: "r", net: "0.250", gross: "0.300" })).toBe("0.250");
    expect(readingWeight(null)).toBeNull();
  });

  it("validates item config", () => {
    const values = { ...itemConfigValues(null), item_id: "m1", tolerance_pct: "2" };

    expect(itemConfigProblems(values)).toEqual({});
    expect(itemConfigProblems({ ...values, item_id: "", tolerance_pct: "200" })).toEqual({ item_id: "errors.itemRequired", tolerance_pct: "errors.percentInvalid" });
    expect(itemConfigBody(values)).toEqual({ scope: "menu", item_id: "m1", weigh_unit: "kg", require_scale: true, tolerance_pct: "2" });
  });
});
