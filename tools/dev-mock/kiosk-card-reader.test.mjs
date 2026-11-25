import { describe, expect, it } from "vitest";

import { cancelHeldCard, decideCard, holdCardReply, inspectCard, isHeld, isHeldDecline, retryHeldCard } from "./kiosk-card-reader.mjs";

const NOW = "2026-11-23T08:00:00.000Z";

const reply = (patch = {}) => ({ id: "k-1", order_no: "42", status: "awaiting_payment", payment: "card", total: "12.000", currency_code: "JOD", order_type: "takeaway", tracker_token: "tok", ...patch });

describe("kiosk card reader simulator", () => {
  it("holds a card order the server approved by itself until the tester answers", () => {
    const state = {};

    expect(holdCardReply(state, reply(), NOW)).toMatchObject({ status: "awaiting_payment", payment: "card" });
    expect(holdCardReply(state, reply({ status: "confirmed" }), NOW)).toMatchObject({ status: "awaiting_payment" });
    expect(inspectCard(state)).toEqual([expect.objectContaining({ id: "k-1", order_no: "42", decision: "waiting" })]);
  });

  it("keeps the { data } envelope", () => {
    const state = {};

    expect(holdCardReply(state, { data: reply({ status: "confirmed" }) }, NOW)).toEqual({ data: expect.objectContaining({ status: "awaiting_payment" }) });
  });

  it("approve lets the real reply through", () => {
    const state = {};

    holdCardReply(state, reply(), NOW);
    expect(decideCard(state, "k-1", "approve")).toMatchObject({ decision: "approved" });
    expect(holdCardReply(state, reply({ status: "confirmed" }), NOW)).toBeNull();
  });

  it("decline shows payment_declined with a retry", () => {
    const state = {};

    holdCardReply(state, reply({ status: "confirmed" }), NOW);
    decideCard(state, "k-1", "decline");
    expect(isHeldDecline(state, "k-1")).toBe(true);
    expect(holdCardReply(state, reply({ status: "confirmed" }), NOW)).toMatchObject({ status: "payment_declined", can_retry: true });
  });

  it("retry by card waits again; retry at the counter becomes a counter ticket", () => {
    const state = {};

    holdCardReply(state, reply({ status: "confirmed" }), NOW);
    decideCard(state, "k-1", "decline");
    expect(retryHeldCard(state, "k-1", "card")).toMatchObject({ status: "awaiting_payment", payment: "card" });

    decideCard(state, "k-1", "decline");
    expect(retryHeldCard(state, "k-1", "counter")).toMatchObject({ status: "awaiting_payment", payment: "counter" });
    expect(holdCardReply(state, reply({ status: "confirmed" }), NOW)).toMatchObject({ payment: "counter", status: "awaiting_payment" });

    // the cashier collected it
    expect(decideCard(state, "k-1", "approve")).toMatchObject({ decision: "approved" });
    expect(holdCardReply(state, reply({ status: "confirmed" }), NOW)).toBeNull();
  });

  it("a retry that isn't a held decline goes to the server", () => {
    const state = {};

    holdCardReply(state, reply(), NOW);
    expect(retryHeldCard(state, "k-1", "card")).toBeNull();
    expect(retryHeldCard(state, "nope", "card")).toBeNull();
  });

  it("leaves counter orders, settled orders and cancellations alone", () => {
    const state = {};

    expect(holdCardReply(state, reply({ payment: "counter" }), NOW)).toBeNull();
    expect(holdCardReply(state, reply({ id: "k-2", status: "cancelled" }), NOW)).toBeNull();

    holdCardReply(state, reply(), NOW);
    expect(holdCardReply(state, reply({ status: "cancelled" }), NOW)).toBeNull();
    expect(decideCard(state, "k-1", "approve")).toBeNull();
  });

  it("decline only while waiting", () => {
    const state = {};

    holdCardReply(state, reply(), NOW);
    decideCard(state, "k-1", "approve");
    expect(decideCard(state, "k-1", "decline")).toBeNull();
  });

  it("a cancel on the kiosk while held is answered here (the server would say paid)", () => {
    const state = {};

    holdCardReply(state, reply({ status: "confirmed" }), NOW);
    expect(isHeld(state, "k-1")).toBe(true);
    expect(cancelHeldCard(state, "k-1")).toMatchObject({ status: "cancelled" });
    expect(isHeld(state, "k-1")).toBe(false);
    expect(cancelHeldCard(state, "k-1")).toBeNull();

    holdCardReply(state, reply({ id: "k-2" }), NOW);
    decideCard(state, "k-2", "approve");
    expect(isHeld(state, "k-2")).toBe(false);
  });
});
