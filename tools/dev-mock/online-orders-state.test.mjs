import { describe, expect, it } from "vitest";

import { acceptOnline, checkoutPlan, enrichDirectOrders, enrichTrack, recordPaid } from "./online-orders-state.mjs";

const T0 = "2026-11-24T11:00:00.000Z";
const row = (patch = {}) => ({ id: "d-1", order_no: "W1", status: "received", pos_order_id: null, pos_error: "DRC_POS_NOT_CONFIGURED", tracker_token: "tok", ...patch });

describe("online orders accepted at the POS", () => {
  it("accept links the POS order once; another POS gets 409", () => {
    const state = {};

    expect(acceptOnline(state, "d-1", {}, T0).status).toBe(422);
    expect(acceptOnline(state, "d-1", { pos_order_id: "p-1", terminal_id: "t-1" }, T0)).toEqual({ status: 200, data: { id: "d-1", status: "accepted", pos_order_id: "p-1" } });
    expect(acceptOnline(state, "d-1", { pos_order_id: "p-1" }, T0).status).toBe(200);
    expect(acceptOnline(state, "d-1", { pos_order_id: "p-2" }, T0)).toMatchObject({ status: 409, data: { code: "DRC_ORDER_ALREADY_ACCEPTED", pos_order_id: "p-1" } });
  });

  it("replies show the link and a status from the kitchen board", () => {
    const state = {};

    expect(enrichDirectOrders(state, { items: [row()] })).toBeNull();

    acceptOnline(state, "d-1", { pos_order_id: "p-1" }, T0);
    expect(enrichDirectOrders(state, { items: [row(), row({ id: "d-2" })] }).items[0]).toMatchObject({ status: "accepted", pos_order_id: "p-1", pos_error: null });

    state.kitchen = { k1: { order_id: "p-1", status: "queued" }, k2: { order_id: "p-1", status: "ready" } };
    expect(enrichDirectOrders(state, row()).status).toBe("preparing");
    expect(enrichTrack(state, "tok", { status: "received" }).status).toBe("preparing");

    state.kitchen.k1.status = "ready";
    expect(enrichDirectOrders(state, { data: row() }).data.status).toBe("ready");

    state.kitchen = { k1: { order_id: "p-1", status: "bumped" } };
    expect(enrichDirectOrders(state, row()).status).toBe("completed");
    // the guest or the restaurant cancelled: kept
    expect(enrichDirectOrders(state, row({ status: "cancelled" })).status).toBe("cancelled");
  });
});

describe("online card payment (the bank simulator, until the server's gateway works)", () => {
  const body = (patch = {}) => ({ payment_method: "online", payment_token: "tok_success", idempotency_key: "k-12345678", expected_total: 4.25, ...patch });

  it("declined: answered here; approved: the server makes it, as cash; cash and other tokens: untouched", () => {
    expect(checkoutPlan(body({ payment_token: "tok_declined" }))).toEqual({ reply: { status: 422, data: expect.objectContaining({ code: "DRC_PAYMENT_DECLINED", reason: "card_declined" }) } });
    expect(checkoutPlan(body())).toEqual({ forward: { payment_method: "cod", idempotency_key: "k-12345678", expected_total: 4.25 }, paid: true });
    expect(checkoutPlan(body({ payment_method: "cod", payment_token: undefined }))).toEqual({ forward: body({ payment_method: "cod", payment_token: undefined }) });
    expect(checkoutPlan(body({ payment_token: "tok_real" }))).toEqual({ forward: body({ payment_token: "tok_real" }) });
  });

  it("every reply shows a paid order paid online (the guest's page, the staff list, the POS)", () => {
    const state = {};

    recordPaid(state, { id: "d-9", status: "received", payment_method: "cod", payment_status: "cod_due" }, T0);
    expect(enrichDirectOrders(state, { id: "d-9", payment_method: "cod", payment_status: "cod_due" })).toMatchObject({ payment_method: "online", payment_status: "paid", paid_at: T0 });
    expect(enrichDirectOrders(state, { items: [row({ id: "d-9" }), row()] }).items.map((entry) => entry.payment_status)).toEqual(["paid", undefined]);
    expect(enrichDirectOrders(state, { id: "other" })).toBeNull();
  });
});
