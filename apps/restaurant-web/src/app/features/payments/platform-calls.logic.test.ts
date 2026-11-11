import {
  describe,
  expect,
  it,
} from "vitest";

import {
  MASK,
  callOutcome,
  callRequest,
  callTargets,
  inputSkeleton,
  maskSecrets,
} from "./connector-call.logic";

import {
  consumeBody,
  defaultScaleId,
  isRetryable,
  quantityText,
  scaleChoices,
  shouldConsume,
  weighProblem,
  weighQuery,
  weightUnitOf,
} from "./scale-weigh.logic";

import type {
  ConnectorEndpoint,
  Scale,
} from "./payments-types";

const endpoint = (patch: Partial<ConnectorEndpoint>): ConnectorEndpoint => ({ id: "e1", code: "get-order", name: "Get order", method: "get", path: "/orders/{{input.id}}", ...patch });

const scale = (patch: Partial<Scale>): Scale => ({ id: "s1", branch_id: "b1", terminal_id: null, device_id: null, code: "s", name: "Front", protocol: "cas_standard", unit: "kg", ...patch });

describe("connector call (N1 §7)", () => {
  it("lists active endpoints by name with the method", () => {
    const rows = callTargets([endpoint({}), endpoint({ id: "e2", code: "off", name: "Off", is_active: false }), endpoint({ id: "e3", code: "post", name: "Create", method: "post" })]);

    expect(rows).toEqual([
      { value: "get-order", label: "Get order", method: "GET" },
      { value: "post", label: "Create", method: "POST" },
    ]);
    expect(callTargets(null)).toEqual([]);
  });

  it("checks the JSON input before sending", () => {
    expect(callRequest({ endpointCode: "", input: "" }).problem).toBe("endpoint");
    expect(callRequest({ endpointCode: "x", input: "{bad" }).problem).toBe("errors.jsonInvalid");
    expect(callRequest({ endpointCode: "x", input: "[1]" }).problem).toBe("errors.jsonObject");
    expect(callRequest({ endpointCode: "x", input: "" })).toEqual({ body: { endpoint_code: "x" }, problem: null });
    expect(callRequest({ endpointCode: "x", input: "{\"id\":\"7\"}" }, "corr-1").body).toEqual({ endpoint_code: "x", input: { id: "7" }, correlation_id: "corr-1" });
  });

  it("builds a starter input from the templates and mapping", () => {
    const skeleton = inputSkeleton(endpoint({ body_template: { note: "{{input.note}}", n: "{{ mapped.x }}" }, request_mapping: [{ to: "a", from: "qty" }] }));

    expect(JSON.parse(skeleton)).toEqual({ id: "", note: "", qty: "" });
    expect(inputSkeleton(endpoint({ path: "/ping" }))).toBe("");
    expect(inputSkeleton(null)).toBe("");
  });

  it("names the outcome", () => {
    expect(callOutcome({ ok: true, status: 200 })).toBe("ok");
    expect(callOutcome({ ok: false, status: 404 })).toBe("rejected");
    expect(callOutcome({ ok: false, status: null })).toBe("failed");
    expect(callOutcome({ ok: false, status: 0 })).toBe("failed");
  });

  it("masks secret-looking keys at any depth", () => {
    expect(maskSecrets({ token: "abc", data: { api_key: "k", name: "n", list: [{ password: "p" }] }, client_secret: "" })).toEqual({ token: MASK, data: { api_key: MASK, name: "n", list: [{ password: MASK }] }, client_secret: "" });
    expect(maskSecrets("plain")).toBe("plain");
  });
});

describe("scale weigh + consume (N1 §8.2)", () => {
  it("maps unit codes to weight units", () => {
    expect(weightUnitOf("KG")).toBe("kg");
    expect(weightUnitOf(" Gram ")).toBe("g");
    expect(weightUnitOf("lbs")).toBe("lb");
    expect(weightUnitOf("PCS")).toBeNull();
    expect(weightUnitOf(null)).toBeNull();
  });

  it("offers active scales, online first, and picks a sensible default", () => {
    const rows = scaleChoices([scale({ id: "a", name: "B", online: false }), scale({ id: "b", name: "Z", online: true }), scale({ id: "c", name: "A", is_active: false })]);

    expect(rows.map((row) => row.id)).toEqual(["b", "a"]);
    expect(defaultScaleId(rows, "a")).toBe("a");
    expect(defaultScaleId(rows, "gone")).toBe("b");
    expect(defaultScaleId([], null)).toBe("");
  });

  it("builds the weigh query", () => {
    expect(weighQuery("kg", 30)).toEqual({ unit: "kg", max_age_seconds: 30 });
    expect(weighQuery(null, 0)).toEqual({});
  });

  it("turns the net weight into a quantity", () => {
    expect(quantityText("1.25000")).toBe("1.25");
    expect(quantityText(0.123456)).toBe("0.1235");
    expect(quantityText("0")).toBeNull();
    expect(quantityText("-1")).toBeNull();
    expect(quantityText(null)).toBeNull();
  });

  it("names refused weighs; only a moving weight is retried", () => {
    expect(weighProblem("SCL_READING_STALE")).toBe("stale");
    expect(weighProblem("SCL_WEIGHT_UNSTABLE")).toBe("unstable");
    expect(weighProblem("SCL_WEIGHT_NOT_POSITIVE")).toBe("empty");
    expect(weighProblem("OTHER")).toBeNull();
    expect(isRetryable("unstable")).toBe(true);
    expect(isRetryable("stale")).toBe(false);
  });

  it("consumes only the unchanged weighed quantity", () => {
    expect(consumeBody("other", "o1")).toEqual({ purpose: "other", ref_id: "o1" });
    expect(consumeBody("pos_line")).toEqual({ purpose: "pos_line" });
    expect(shouldConsume({ readingId: "r", qty: "1.25" }, "1,25")).toBe(true);
    expect(shouldConsume({ readingId: "r", qty: "1.25" }, "1.3")).toBe(false);
    expect(shouldConsume(null, "1")).toBe(false);
  });
});
