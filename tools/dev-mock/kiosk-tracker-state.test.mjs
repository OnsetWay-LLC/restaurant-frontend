import { describe, expect, it } from "vitest";

import {
  advanceTracker,
  computeBoard,
  computeTrackerStatus,
  enrichBoardReply,
  enrichTrackerReply,
  learnKitchenOrders,
  matchOrder,
  READY_HOLD_MS,
  recordKioskOrder,
  recordKioskSetup,
  recordPosTracker,
  recordStaffKioskOrders,
  trackerItems,
  trackerTokenOf,
} from "./kiosk-tracker-state.mjs";

import { createState, recordItemAction, recordTickets } from "./table-pager-state.mjs";

const T0 = "2026-11-19T12:00:00.000Z";
const at = (seconds) => new Date(Date.parse(T0) + seconds * 1000).toISOString();

const kioskReply = (extra = {}) => ({ id: "k-1", order_no: "17", status: "awaiting_payment", payment: "counter", order_type: "takeaway", total: "9.5000", created_at: T0, tracker_token: "tok-17", ...extra });

const ticket = (items, extra = {}) => ({ tickets: [{ id: "t-1", order_id: "o-17", daily_no: 17, order_type: "takeaway", table_code: null, fired_at: at(30), items, ...extra }] });

function kioskWithKitchen(itemStatus = "queued") {
  const state = createState();

  recordKioskOrder(state, kioskReply(), T0);
  recordTickets(state, ticket([{ id: "i-1", name: "Burger", quantity: 1, status: itemStatus }]), at(30));
  learnKitchenOrders(state, ticket([]), "b-1", at(30));

  return state;
}

describe("trackerTokenOf", () => {
  it("reads the field or the /o/<token> url", () => {
    expect(trackerTokenOf({ tracker_token: "abc12345" })).toBe("abc12345");
    expect(trackerTokenOf({ url: "https://x.test/o/Zz_9-abcd?x=1" })).toBe("Zz_9-abcd");
    expect(trackerTokenOf({ url: "https://x.test/menu" })).toBeNull();
  });
});

describe("recordKioskOrder", () => {
  it("remembers the tracker token, number, payment and type", () => {
    const state = createState();
    const record = recordKioskOrder(state, { data: kioskReply() }, at(1));

    expect(record).toMatchObject({ token: "tok-17", kiosk_order_id: "k-1", order_no: "17", payment: "counter", order_type: "takeaway", created_at: T0, status: "awaiting_payment" });
  });

  it("keeps an order whose token is still null and links it later", () => {
    const state = createState();

    recordKioskOrder(state, kioskReply({ tracker_token: null, created_at: undefined }), T0);
    expect(state.kiosk.trackers).toEqual({});

    const record = recordKioskOrder(state, kioskReply({ status: "confirmed", order_no: undefined, created_at: undefined }), at(60));

    expect(record).toMatchObject({ order_no: "17", status: "confirmed", created_at: T0 });
    expect(state.kiosk.pending).toEqual({});
  });
});

describe("computeTrackerStatus", () => {
  it("follows the kitchen items", () => {
    expect(computeTrackerStatus({ baseStatus: "confirmed", kitchenItems: [] })).toBe("confirmed");
    expect(computeTrackerStatus({ baseStatus: "awaiting_payment", kitchenItems: [] })).toBeNull();
    expect(computeTrackerStatus({ baseStatus: null, kitchenItems: [{ status: "ready" }, { status: "cooking" }] })).toBe("in_kitchen");
    expect(computeTrackerStatus({ baseStatus: null, kitchenItems: [{ status: "ready" }, { status: "voided" }] })).toBe("ready");
    expect(computeTrackerStatus({ baseStatus: null, kitchenItems: [{ status: "bumped" }, { status: "ready" }] })).toBe("ready");
    expect(computeTrackerStatus({ baseStatus: null, kitchenItems: [{ status: "bumped" }] })).toBe("completed");
    expect(computeTrackerStatus({ baseStatus: null, kitchenItems: [{ status: "voided" }] })).toBe("cancelled");
    expect(computeTrackerStatus({ baseStatus: "cancelled", kitchenItems: [{ status: "queued" }] })).toBe("cancelled");
  });
});

describe("advanceTracker", () => {
  it("vibrates once on ready and holds ready before completed", () => {
    const first = advanceTracker({}, "completed", at(0));

    expect(first).toMatchObject({ shown: "ready", vibrate: true });

    const second = advanceTracker(first.next, "completed", at(10));

    expect(second).toMatchObject({ shown: "ready", vibrate: false });

    const third = advanceTracker(second.next, "completed", at(READY_HOLD_MS / 1000 + 1));

    expect(third.shown).toBe("completed");
    expect(third.next.completed_at).toBe(at(READY_HOLD_MS / 1000 + 1));
  });

  it("a recall clears ready so the next ready rings again", () => {
    const ready = advanceTracker({}, "ready", at(0)).next;
    const back = advanceTracker(ready, "in_kitchen", at(5)).next;

    expect(back.ready_at).toBeNull();
    expect(advanceTracker(back, "ready", at(9)).vibrate).toBe(true);
  });
});

describe("matchOrder", () => {
  it("matches the no-table order with the same number after the kiosk order", () => {
    const state = kioskWithKitchen();

    expect(matchOrder(state, state.kiosk.trackers["tok-17"])).toBe("o-17");
  });

  it("ignores table orders and yesterday's number", () => {
    const state = createState();

    recordKioskOrder(state, kioskReply(), T0);
    recordTickets(state, ticket([{ id: "i-1", name: "Burger", status: "queued" }], { table_code: "T5" }), at(30));
    recordTickets(state, { tickets: [{ id: "t-2", order_id: "o-old", daily_no: 17, table_code: null, items: [{ id: "i-2", name: "Tea", status: "ready" }] }] }, "2026-11-18T09:00:00.000Z");

    expect(matchOrder(state, state.kiosk.trackers["tok-17"])).toBeNull();
  });

  it("uses the POS order of the staff list or the receipt tracker", () => {
    const state = createState();

    recordKioskOrder(state, kioskReply(), T0);
    recordStaffKioskOrders(state, { items: [{ id: "k-1", pos_order_id: "o-99", status: "confirmed" }] }, "b-1", at(5));

    expect(state.kiosk.trackers["tok-17"]).toMatchObject({ pos_order_id: "o-99", status: "confirmed", branch_id: "b-1" });

    recordPosTracker(state, "o-50", { url: "https://x.test/o/receipt-50" }, at(5));

    expect(state.kiosk.trackers["receipt-50"]).toMatchObject({ source: "pos", pos_order_id: "o-50" });
  });
});

describe("enrichTrackerReply", () => {
  const real = (status = "confirmed") => ({ order_no: "17", status, ready_at: null, vibrate: false, poll_after_seconds: 10 });

  it("passes the real reply through when nothing matches", () => {
    const state = createState();

    expect(enrichTrackerReply(state, "unknown", { order_no: "5", status: "in_kitchen", poll_after_seconds: 10 }, T0)).toBeNull();
  });

  it("adds the restaurant's look from the kiosk setup, never over the server's", () => {
    const state = createState();
    const branding = { template: "classic", colors: { primary: "#c00" } };

    recordKioskSetup(state, { branch_code: "AB01", restaurant_name: "الحلوين", branding, menu: { categories: [] } });

    expect(enrichTrackerReply(state, "unknown", { order_no: "5", status: "in_kitchen", poll_after_seconds: 10 }, T0)).toMatchObject({ branding, restaurant_name: "الحلوين", branch_code: "AB01" });
    expect(enrichTrackerReply(state, "unknown", { order_no: "5", status: "in_kitchen", branding: { template: "own" }, restaurant_name: "X", branch_code: "B" }, T0)).toBeNull();
  });

  it("walks confirmed → in_kitchen → ready (rings once) → completed", () => {
    const state = createState();

    recordKioskOrder(state, kioskReply({ payment: "card", status: "confirmed" }), T0);

    // Not in the kitchen yet: the real "confirmed" passes through (plus the card's fields).
    expect(enrichTrackerReply(state, "tok-17", real(), at(5))).toMatchObject({ status: "confirmed", order_type: "takeaway", pickup: "counter", created_at: T0 });
    expect(enrichTrackerReply(state, "tok-17", real(), at(6)).items).toBeUndefined();

    recordTickets(state, ticket([{ id: "i-1", name: "Burger", status: "queued" }]), at(30));
    expect(enrichTrackerReply(state, "tok-17", real(), at(31))).toMatchObject({ status: "in_kitchen", poll_after_seconds: 4 });

    recordItemAction(state, "i-1", { item: { id: "i-1", status: "ready" }, ticket_id: "t-1" }, at(90));

    const ready = enrichTrackerReply(state, "tok-17", real(), at(91));

    expect(ready).toMatchObject({ status: "ready", vibrate: true, ready_at: at(91) });
    expect(enrichTrackerReply(state, "tok-17", real(), at(95)).vibrate).toBe(false);

    recordItemAction(state, "i-1", { item: { id: "i-1", status: "bumped" }, ticket_id: "t-1" }, at(200));
    expect(enrichTrackerReply(state, "tok-17", { data: real() }, at(201)).data).toMatchObject({ status: "completed", ready_at: at(91), vibrate: false });
  });

  it("a counter order sent by the cashier before paying shows in_kitchen", () => {
    const state = kioskWithKitchen("cooking");

    expect(enrichTrackerReply(state, "tok-17", real("confirmed"), at(40)).status).toBe("in_kitchen");
  });

  it("learns a receipt tracker from the real reply and matches by number", () => {
    const state = createState();

    recordTickets(state, ticket([{ id: "i-1", name: "Burger", status: "ready" }]), at(30));

    expect(enrichTrackerReply(state, "receipt-x", real(), at(20))).toMatchObject({ status: "ready", vibrate: true });
  });
});

describe("board", () => {
  it("adds preparing / ready numbers for the branch, merged without duplicates", () => {
    const state = kioskWithKitchen("cooking");

    recordTickets(state, { tickets: [{ id: "t-3", order_id: "o-21", daily_no: 21, table_code: null, items: [{ id: "i-3", name: "Tea", status: "ready" }] }] }, at(60));
    recordTickets(state, { tickets: [{ id: "t-4", order_id: "o-30", daily_no: 30, table_code: "T2", items: [{ id: "i-4", name: "Soup", status: "ready" }] }] }, at(60));

    const reply = enrichBoardReply(state, "b-1", { ready: ["21", "5"], preparing: ["17", "8"] }, at(70));

    expect(reply.preparing.sort()).toEqual(["17", "8"]);
    expect(reply.ready.sort()).toEqual(["21", "5"]);
  });

  it("skips another branch's orders", () => {
    const state = kioskWithKitchen("cooking");

    expect(computeBoard(state, "b-2", at(40)).preparing).toEqual([]);
  });

  it("moves a number to ready and drops it ~10 min after completed", () => {
    const state = kioskWithKitchen("ready");

    expect(enrichBoardReply(state, "b-1", { ready: [], preparing: ["17"] }, at(40))).toEqual({ ready: ["17"], preparing: [] });

    recordItemAction(state, "i-1", { item: { id: "i-1", status: "bumped" }, ticket_id: "t-1" }, at(100));

    expect(enrichBoardReply(state, "b-1", { ready: [], preparing: [] }, at(101)).ready).toEqual(["17"]);
    expect(enrichBoardReply(state, "b-1", { ready: ["17"], preparing: [] }, at(101 + 11 * 60)).ready).toEqual([]);
  });
});

describe("tracker card fields (items, order_type)", () => {
  const real = (status = "confirmed") => ({ order_no: "17", status, ready_at: null, vibrate: false, poll_after_seconds: 10 });
  const setup = { menu: { categories: [{ items: [{ id: "m-burger", name: "Burger" }, { id: "m-cola", names: { ar: "كولا" } }] }] } };
  const body = { order_type: "takeaway", payment: "counter", lines: [{ item_id: "m-burger", quantity: 2, modifiers: [] }, { item_id: "m-cola", quantity: 1 }, { item_id: "m-unknown", quantity: 1 }] };

  it("names the kiosk's lines from the setup menu before the kitchen has them", () => {
    const state = createState();

    recordKioskSetup(state, setup);
    recordKioskOrder(state, kioskReply({ status: "confirmed" }), T0, body);

    expect(enrichTrackerReply(state, "tok-17", real(), at(5)).items).toEqual([
      { name: "Burger", quantity: 2, status: "waiting" },
      { name: "كولا", quantity: 1, status: "waiting" },
    ]);
  });

  it("keeps the lines when the token comes later", () => {
    const state = createState();

    recordKioskSetup(state, setup);
    recordKioskOrder(state, kioskReply({ tracker_token: null }), T0, body);
    recordKioskOrder(state, kioskReply({ status: "confirmed" }), at(10));

    expect(trackerItems(state, state.kiosk.trackers["tok-17"], "confirmed")).toHaveLength(2);
  });

  it("uses the kitchen's items with their status once it has them", () => {
    const state = createState();

    recordKioskSetup(state, setup);
    recordKioskOrder(state, kioskReply({ status: "confirmed" }), T0, body);
    recordTickets(state, ticket([{ id: "i-1", name: "Burger", quantity: 2, status: "ready" }, { id: "i-2", name: "Cola", quantity: 1, status: "cooking" }]), at(30));

    expect(enrichTrackerReply(state, "tok-17", real(), at(31))).toMatchObject({
      status: "in_kitchen",
      order_type: "takeaway",
      items: [
        { name: "Burger", quantity: 2, status: "ready" },
        { name: "Cola", quantity: 1, status: "cooking" },
      ],
    });
  });

  it("never overrides the server's own fields", () => {
    const state = createState();

    recordKioskSetup(state, setup);
    recordKioskOrder(state, kioskReply({ status: "confirmed" }), T0, body);

    const reply = enrichTrackerReply(state, "tok-17", { ...real(), items: [], order_type: "dine_in", pickup: "table", created_at: T0 }, at(5));

    expect(reply).toBeNull();
  });
});
