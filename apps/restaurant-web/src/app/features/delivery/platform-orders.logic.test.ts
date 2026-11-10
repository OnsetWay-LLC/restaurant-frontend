import { describe, expect, it } from "vitest";

import {
  canRetryEvent,
  manualBody,
  manualProblems,
  mapPlatformOrder,
  mapWebhookEvent,
  pagedOf,
  poActions,
  unmappedCodes,
  type ManualValues,
} from "./platform-orders/po-logic";

const ALL = { manage: true, platform: true };

describe("platform orders (D1 §5)", () => {
  it("reads flat and nested names and the money fields", () => {
    const order = mapPlatformOrder({
      id: "o1",
      provider: { id: "p1", name: "Talabat" },
      branch_name: "Main",
      provider_order_id: "TB-77",
      status: "delivered",
      commission_amount: "1.2500",
      expected_net_payout: "8.7500",
      revenue_je_id: null,
      revenue_post_error: "no account",
      platform_status: "delivered",
      lines: [{ external_code: "B1", quantity: "2", unit_price: "5.0000", menu_item_id: null }],
    });

    expect(order.providerName).toBe("Talabat");
    expect(order.providerId).toBe("p1");
    expect(order.branchName).toBe("Main");
    expect(order.orderRef).toBe("TB-77");
    expect(order.revenuePosted).toBe(false);
    expect(order.revenuePostError).toBe("no account");
    expect(order.lines[0]).toMatchObject({ code: "B1", quantity: 2, mapped: false });
  });

  it("offers actions by status and permission", () => {
    const fresh = mapPlatformOrder({ id: "1", status: "new" });

    expect(poActions(fresh, ALL)).toMatchObject({ accept: true, reject: true, cancel: true, advance: [] });
    expect(poActions(fresh, { manage: false, platform: false })).toMatchObject({ accept: false, cancel: false });
    expect(poActions(mapPlatformOrder({ id: "1", status: "ready" }), ALL).advance).toEqual(["picked_up", "delivered"]);
    expect(poActions(mapPlatformOrder({ id: "1", status: "accepted" }), ALL).advance).toEqual(["preparing", "ready", "picked_up", "delivered"]);
    expect(poActions(mapPlatformOrder({ id: "1", status: "delivered" }), ALL)).toMatchObject({ postRevenue: true, cancel: false, advance: [] });
  });

  it("allows returning stock once, only for a cancelled order kept as waste", () => {
    expect(poActions(mapPlatformOrder({ id: "1", status: "cancelled", stock_effect: "kept_as_waste" }), ALL).returnStock).toBe(true);
    expect(poActions(mapPlatformOrder({ id: "1", status: "cancelled", stock_effect: "kept_as_waste", stock_returned_at: "2026-11-10" }), ALL).returnStock).toBe(false);
    expect(poActions(mapPlatformOrder({ id: "1", status: "cancelled", stock_effect: "returned" }), ALL).returnStock).toBe(false);
    expect(poActions(mapPlatformOrder({ id: "1", status: "cancelled", stock_effect: "kept_as_waste" }), { manage: true, platform: false }).returnStock).toBe(false);
  });

  it("reads unmapped codes from the 422 details", () => {
    expect(unmappedCodes({ unmapped: ["A", { external_code: "B" }] })).toEqual(["A", "B"]);
    expect(unmappedCodes({ codes: ["X"] })).toEqual(["X"]);
    expect(unmappedCodes(null)).toEqual([]);
  });

  it("reads paged replies in any shape", () => {
    expect(pagedOf([{ id: 1 }]).total).toBe(1);
    expect(pagedOf({ items: [{}, {}], total: 9 }).total).toBe(9);
    expect(pagedOf({ data: [{}], meta: { total: 4 } })).toMatchObject({ total: 4 });
  });
});

describe("manual platform order", () => {
  const base: ManualValues = {
    providerId: "p",
    branchId: "b",
    orderRef: " TB-1 ",
    collectionMode: "restaurant_collects",
    placedAt: "2026-11-10T12:30",
    promoCode: "",
    lines: [{ code: "B1", quantity: "2", unitPrice: "" }, { code: "", quantity: "", unitPrice: "" }],
  };

  it("validates", () => {
    expect(manualProblems(base)).toEqual([]);
    expect(manualProblems({ ...base, providerId: "", orderRef: " ", lines: [] })).toEqual(["provider", "orderRef", "lines"]);
    expect(manualProblems({ ...base, lines: [{ code: "", quantity: "0", unitPrice: "1.23456" }] })).toEqual(["lineCode", "lineQty", "linePrice"]);
  });

  it("builds the body without empty lines or optional fields", () => {
    const body = manualBody(base);

    expect(body.provider_order_id).toBe("TB-1");
    expect(body.lines).toEqual([{ external_code: "B1", quantity: 2 }]);
    expect(body).not.toHaveProperty("promo_code");
    expect(manualBody({ ...base, promoCode: "SAVE", lines: [{ code: "B1", quantity: "1", unitPrice: "3.5" }] })).toMatchObject({ promo_code: "SAVE", lines: [{ unit_price: "3.5" }] });
  });
});

describe("webhook events", () => {
  it("reads and decides retry", () => {
    const event = mapWebhookEvent({ id: "e", provider_name: "Careem", type: "order.created", status: "failed", last_error: "bad", attempt_count: 3 });

    expect(event).toMatchObject({ providerName: "Careem", eventType: "order.created", error: "bad", attempts: 3 });
    expect(canRetryEvent(event)).toBe(true);
    expect(canRetryEvent({ ...event, status: "processed" })).toBe(false);
  });
});
