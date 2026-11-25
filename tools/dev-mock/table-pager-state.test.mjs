import { describe, expect, it } from "vitest";

import {
  addMockLine,
  advance,
  computeItems,
  computeOrderStatus,
  createState,
  enrichSessionReply,
  errorCodeOf,
  findTable,
  freezeBatch,
  guestCanOrder,
  guestView,
  hasMockPending,
  markMockConverted,
  markMockRejected,
  mockHandlesOrdering,
  mockSentRows,
  mockWaiterRows,
  openOrderOf,
  orderLineBodies,
  pickTerminal,
  saveSettings,
  settingsFor,
  splitSettingsBody,
  submitMockDraft,
  upgradeState,
  withMockSentRows,
  withSettings,
  withWaiterRows,
  menuNames,
  orderFromReply,
  recordConvert,
  recordDraftItem,
  recordItemAction,
  recordReject,
  recordSession,
  recordTickets,
  setMenu,
} from "./table-pager-state.mjs";

const item = (status, extra = {}) => ({ name: "Shawarma", quantity: 1, status, ...extra });

describe("computeOrderStatus", () => {
  it("rejected → cancelled; not converted → null", () => {
    expect(computeOrderStatus({ draftStatus: "rejected", converted: false, kitchenSent: false, kitchenItems: [] })).toBe("cancelled");
    expect(computeOrderStatus({ draftStatus: "submitted", converted: false, kitchenSent: false, kitchenItems: [] })).toBeNull();
  });

  it("converted without kitchen items → accepted, or in_kitchen once sent", () => {
    expect(computeOrderStatus({ draftStatus: "converted", converted: true, kitchenSent: false, kitchenItems: [] })).toBe("accepted");
    expect(computeOrderStatus({ draftStatus: "converted", converted: true, kitchenSent: true, kitchenItems: [] })).toBe("in_kitchen");
  });

  it("follows the kitchen items", () => {
    const at = (statuses) => computeOrderStatus({ draftStatus: "converted", converted: true, kitchenSent: true, kitchenItems: statuses.map((status) => item(status)) });

    expect(at(["queued", "ready"])).toBe("in_kitchen");
    expect(at(["cooking"])).toBe("in_kitchen");
    expect(at(["ready", "bumped"])).toBe("ready");
    expect(at(["ready", "voided"])).toBe("ready");
    expect(at(["bumped", "bumped", "voided"])).toBe("served");
    expect(at(["voided"])).toBe("cancelled");
  });
});

describe("computeItems", () => {
  const lines = [
    { name: "Shawarma", quantity: 2, notes: "no garlic" },
    { name: "Lemonade", quantity: 1, notes: null },
  ];

  it("lines only before the kitchen, with the order's stage", () => {
    expect(computeItems({ lines, kitchenItems: [], orderStatus: "accepted" }).map((row) => row.status)).toEqual(["waiting", "waiting"]);
    expect(computeItems({ lines, kitchenItems: [], orderStatus: "cancelled" }).map((row) => row.status)).toEqual(["cancelled", "cancelled"]);
  });

  it("kitchen statuses win; lines the kitchen doesn't cook follow the order", () => {
    const rows = computeItems({ lines, kitchenItems: [item("cooking", { quantity: 2, notes: "no garlic" })], orderStatus: "in_kitchen" });

    expect(rows).toEqual([
      { name: "Shawarma", quantity: 2, status: "cooking", notes: "no garlic" },
      { name: "Lemonade", quantity: 1, status: "waiting", notes: null },
    ]);
  });

  it("maps every kitchen status", () => {
    const rows = computeItems({ lines: [], kitchenItems: ["queued", "cooking", "ready", "bumped", "voided"].map((status) => item(status)), orderStatus: "in_kitchen" });

    expect(rows.map((row) => row.status)).toEqual(["waiting", "cooking", "ready", "served", "cancelled"]);
  });

  it("kitchen names none of the lines → kitchen items only", () => {
    expect(computeItems({ lines, kitchenItems: [{ name: "شاورما", quantity: 2, status: "ready" }], orderStatus: "ready" })).toHaveLength(1);
  });
});

describe("advance", () => {
  it("vibrates once when ready, keeps the first ready time", () => {
    const first = advance({}, "ready", "T1");

    expect(first.vibrate).toBe(true);
    expect(first.next.ready_at).toBe("T1");

    const second = advance(first.next, "ready", "T2");

    expect(second.vibrate).toBe(false);
    expect(second.next.ready_at).toBe("T1");

    const served = advance(second.next, "served", "T3");

    expect(served.vibrate).toBe(false);
    expect(served.next.served_at).toBe("T3");
  });

  it("a recall back to the kitchen clears ready so it rings again", () => {
    const recalled = advance({ ready_at: "T1", vibrated: true }, "in_kitchen", "T2");

    expect(recalled.next).toEqual({ ready_at: null, served_at: null, vibrated: false });
    expect(advance(recalled.next, "ready", "T3").vibrate).toBe(true);
  });
});

describe("readers", () => {
  it("menu names from categories and sub-categories", () => {
    expect(menuNames({ categories: [{ items: [{ id: "i1", name: "Tea" }], subcategories: [{ items: [{ id: "i2", names: { ar: "قهوة" } }] }] }] })).toEqual({ i1: "Tea", i2: "قهوة" });
  });

  it("order id / number from a convert reply", () => {
    expect(orderFromReply({ order: { id: "o1", daily_no: 12 } })).toEqual({ orderId: "o1", orderNo: "12" });
    expect(orderFromReply({ failed: [], warnings: [] })).toEqual({ orderId: null, orderNo: null });
  });
});

describe("the whole flow", () => {
  const reply = (status, extra = {}) => ({ can_order: true, sent_drafts: [{ id: "d1", status, mode: "waiter", submitted_at: "2026-11-19T12:00:05.000Z", reject_reason: null, ...extra }] });

  function sentOrder() {
    const state = createState();

    recordSession(state, "S", { session_token: "S", table: { code: "T5" } });
    setMenu(state, "S", { categories: [{ items: [{ id: "m1", name: "Shawarma" }] }] });
    recordDraftItem(state, "S", { item_id: "m1", quantity: 2, notes: "no garlic" }, { ok: true });
    freezeBatch(state, "S", "2026-11-19T12:00:00.000Z");

    return state;
  }

  it("binds the draft, then walks accepted → in_kitchen → ready → served", () => {
    const state = sentOrder();
    const waiting = enrichSessionReply(state, "S", reply("submitted"), "2026-11-19T12:00:10.000Z");

    expect(waiting.sent_drafts[0]).toMatchObject({ order_status: null, items: [{ name: "Shawarma", quantity: 2, status: "waiting", notes: "no garlic" }], vibrate: false });

    recordConvert(state, "d1", false, { failed: [] }, "2026-11-19T12:01:00.000Z");
    expect(enrichSessionReply(state, "S", reply("converted"), "2026-11-19T12:01:05.000Z").sent_drafts[0]).toMatchObject({ order_status: "accepted", accepted_at: "2026-11-19T12:01:00.000Z" });

    // no order id from convert: bound by table + time
    recordTickets(state, { items: [{ id: "t1", order_id: "o9", daily_no: 31, table_code: "T5", fired_at: "2026-11-19T12:02:00.000Z", items: [{ id: "k1", name: "Shawarma", quantity: 2, status: "queued" }] }] }, "2026-11-19T12:02:01.000Z");

    const kitchen = enrichSessionReply(state, "S", reply("converted"), "2026-11-19T12:02:05.000Z").sent_drafts[0];

    expect(kitchen).toMatchObject({ order_no: "31", order_status: "in_kitchen", items: [{ status: "waiting" }] });

    recordItemAction(state, "k1", { item: { id: "k1", status: "ready" }, ticket_id: "t1" }, "2026-11-19T12:09:00.000Z");

    const ready = enrichSessionReply(state, "S", reply("converted"), "2026-11-19T12:09:05.000Z").sent_drafts[0];

    expect(ready).toMatchObject({ order_status: "ready", ready_at: "2026-11-19T12:09:05.000Z", vibrate: true, items: [{ status: "ready" }] });
    expect(enrichSessionReply(state, "S", reply("converted"), "2026-11-19T12:09:10.000Z").sent_drafts[0].vibrate).toBe(false);

    recordItemAction(state, "k1", { item: { id: "k1", status: "bumped" } }, "2026-11-19T12:10:00.000Z");
    expect(enrichSessionReply(state, "S", reply("converted"), "2026-11-19T12:10:05.000Z").sent_drafts[0]).toMatchObject({ order_status: "served", served_at: "2026-11-19T12:10:05.000Z", items: [{ status: "served" }] });
  });

  it("a second order from the same table joins the open order and gets only its own items", () => {
    const state = sentOrder();
    const two = (statusA, statusB) => ({
      can_order: true,
      sent_drafts: [
        { id: "d1", status: statusA, mode: "waiter", submitted_at: "2026-11-19T12:00:05.000Z", reject_reason: null },
        { id: "d2", status: statusB, mode: "waiter", submitted_at: "2026-11-19T12:05:05.000Z", reject_reason: null },
      ],
    });

    enrichSessionReply(state, "S", reply("submitted"), "2026-11-19T12:00:10.000Z");
    recordConvert(state, "d1", true, {}, "2026-11-19T12:01:00.000Z");
    recordTickets(state, { items: [{ id: "t1", order_id: "o9", daily_no: 31, table_code: "T5", fired_at: "2026-11-19T12:01:30.000Z", items: [{ id: "k1", name: "Shawarma", quantity: 2, status: "queued" }] }] }, "2026-11-19T12:01:31.000Z");
    enrichSessionReply(state, "S", reply("converted"), "2026-11-19T12:02:00.000Z");

    // second batch: same table, added to order o9, the ticket keeps its old fired_at
    recordDraftItem(state, "S", { item_id: "m1", quantity: 1 }, { ok: true });
    freezeBatch(state, "S", "2026-11-19T12:05:00.000Z");
    enrichSessionReply(state, "S", two("converted", "submitted"), "2026-11-19T12:05:10.000Z");
    recordConvert(state, "d2", true, {}, "2026-11-19T12:06:00.000Z");
    recordTickets(state, { items: [{ id: "t1", order_id: "o9", daily_no: 31, table_code: "T5", fired_at: "2026-11-19T12:01:30.000Z", items: [{ id: "k1", name: "Shawarma", quantity: 2, status: "queued" }, { id: "k2", name: "Shawarma", quantity: 1, status: "queued" }] }] }, "2026-11-19T12:06:10.000Z");

    const [first, second] = enrichSessionReply(state, "S", two("converted", "converted"), "2026-11-19T12:06:20.000Z").sent_drafts;

    expect(first.items).toHaveLength(1);
    expect(second).toMatchObject({ order_no: "31", order_status: "in_kitchen", items: [{ quantity: 1 }] });

    recordItemAction(state, "k2", { item: { id: "k2", status: "ready" }, ticket_id: "t1" }, "2026-11-19T12:09:00.000Z");
    expect(enrichSessionReply(state, "S", two("converted", "converted"), "2026-11-19T12:09:05.000Z").sent_drafts[1].order_status).toBe("ready");
  });

  it("ignores another table's ticket and one fired too late", () => {
    const state = sentOrder();

    enrichSessionReply(state, "S", reply("submitted"), "2026-11-19T12:00:10.000Z");
    recordConvert(state, "d1", true, {}, "2026-11-19T12:01:00.000Z");
    recordTickets(
      state,
      {
        tickets: [
          { id: "t1", order_id: "oX", table_code: "T6", fired_at: "2026-11-19T12:02:00.000Z", items: [{ id: "k1", name: "Shawarma", status: "ready" }] },
          { id: "t2", order_id: "oY", table_code: "T5", fired_at: "2026-11-19T12:30:00.000Z", items: [{ id: "k2", name: "Shawarma", status: "ready" }] },
        ],
      },
      "2026-11-19T12:30:01.000Z",
    );

    expect(enrichSessionReply(state, "S", reply("converted"), "2026-11-19T12:30:05.000Z").sent_drafts[0].order_status).toBe("in_kitchen");
  });

  it("refused → cancelled; unknown drafts and odd replies pass untouched", () => {
    const state = sentOrder();

    enrichSessionReply(state, "S", reply("submitted"), "2026-11-19T12:00:10.000Z");
    recordReject(state, "d1");
    expect(enrichSessionReply(state, "S", reply("rejected", { reject_reason: "out of stock" }), "2026-11-19T12:01:00.000Z").sent_drafts[0]).toMatchObject({ order_status: "cancelled", reject_reason: "out of stock", items: [{ status: "cancelled" }] });

    expect(enrichSessionReply(createState(), "S", reply("submitted"), "T")).toBeNull();
    expect(enrichSessionReply(state, "S", { can_order: true }, "T")).toBeNull();
    expect(enrichSessionReply(state, "S", "nope", "T")).toBeNull();
  });

  it("keeps a { data } envelope", () => {
    const state = sentOrder();
    const out = enrichSessionReply(state, "S", { data: reply("submitted") }, "2026-11-19T12:00:10.000Z");

    expect(out.data.sent_drafts[0].order_status).toBeNull();
  });
});

describe("table QR mode settings", () => {
  it("defaults to the current behaviour and keeps per-branch values", () => {
    const state = createState();

    expect(settingsFor(state, "b1")).toEqual({ table_qr_mode: "order", order_start: "after_waiter_opens" });
    saveSettings(state, "b1", { table_qr_mode: "menu_and_call" });
    expect(settingsFor(state, "b1")).toEqual({ table_qr_mode: "menu_and_call", order_start: "after_waiter_opens" });
    saveSettings(state, "b1", { table_qr_mode: "order", order_start: "anytime" });
    expect(settingsFor(state, "b1")).toEqual({ table_qr_mode: "order", order_start: "anytime" });
    expect(settingsFor(state, "b2").table_qr_mode).toBe("order");
    expect(upgradeState({ sessions: {}, drafts: {}, kitchen: {} }).settings).toEqual({});
  });

  it("splits the PUT body and validates the two fields", () => {
    expect(splitSettingsBody({ qr_enabled: true, table_qr_mode: "order", order_start: "anytime" })).toEqual({ rest: { qr_enabled: true }, patch: { table_qr_mode: "order", order_start: "anytime" }, error: null });
    expect(splitSettingsBody({ qr_enabled: false, table_qr_mode: "menu_and_call", order_start: null })).toEqual({ rest: { qr_enabled: false }, patch: { table_qr_mode: "menu_and_call" }, error: null });
    expect(splitSettingsBody({ qr_enabled: true })).toEqual({ rest: { qr_enabled: true }, patch: {}, error: null });
    expect(splitSettingsBody({ table_qr_mode: "kiosk" }).error).toMatch(/table_qr_mode/);
    expect(splitSettingsBody({ order_start: "later" }).error).toMatch(/order_start/);
  });

  it("adds the values to the settings reply, plain or in { data }", () => {
    const values = { table_qr_mode: "order", order_start: "anytime" };

    expect(withSettings({ qr_enabled: true }, values)).toEqual({ qr_enabled: true, ...values });
    expect(withSettings({ data: { qr_enabled: true } }, values)).toEqual({ data: { qr_enabled: true, ...values } });
  });

  it("can_order follows the mode", () => {
    expect(guestCanOrder({ table_qr_mode: "menu_and_call", order_start: "anytime" }, true)).toBe(false);
    expect(guestCanOrder({ table_qr_mode: "order", order_start: "anytime" }, false)).toBe(true);
    expect(guestCanOrder({ table_qr_mode: "order", order_start: "after_waiter_opens" }, false)).toBe(false);
    expect(guestCanOrder({ table_qr_mode: "order", order_start: "after_waiter_opens" }, true)).toBe(true);
  });

  it("guest replies carry the mode (branch from the reply or the remembered session)", () => {
    const state = createState();

    saveSettings(state, "b1", { table_qr_mode: "menu_and_call", order_start: "anytime" });
    expect(guestView(state, "S", { session_token: "S", branch_id: "b1", can_order: true })).toMatchObject({ table_qr_mode: "menu_and_call", order_start: null, can_order: false });
    expect(guestView(state, "S", { can_order: true })).toBeNull();

    recordSession(state, "S", { session_token: "S", branch_id: "b1", table: { id: "t1", code: "T4" } });
    expect(state.sessions.S).toMatchObject({ branch_id: "b1", table_id: "t1", table_code: "T4" });
    saveSettings(state, "b1", { table_qr_mode: "order" });
    expect(guestView(state, "S", { data: { can_order: false } })).toEqual({ data: { can_order: true, table_qr_mode: "order", order_start: "anytime" } });
    expect(mockHandlesOrdering(state, "S")).toBe(true);
    saveSettings(state, "b1", { order_start: "after_waiter_opens" });
    expect(mockHandlesOrdering(state, "S")).toBe(false);
    expect(mockHandlesOrdering(state, "unknown")).toBe(false);
  });

  it("reads the server error code", () => {
    expect(errorCodeOf({ code: "QR_TABLE_NOT_OCCUPIED" })).toBe("QR_TABLE_NOT_OCCUPIED");
    expect(errorCodeOf({ error: { code: "X" } })).toBe("X");
    expect(errorCodeOf(null)).toBeNull();
  });
});

describe("mock drafts from an empty table", () => {
  const seeded = () => {
    const state = createState();

    recordSession(state, "S", { session_token: "S", branch_id: "b1", table: { id: "t1", code: "T4" } });
    setMenu(state, "S", { categories: [{ items: [{ id: "i1", name: "Shawarma" }, { id: "i2", name: "Lemonade" }] }] });

    return state;
  };

  it("keeps the lines, submits them as a waiting draft for the guest and the waiter", () => {
    const state = seeded();

    expect(addMockLine(state, "S", { quantity: 1 })).toBeNull();
    expect(addMockLine(state, "S", { item_id: "i1", quantity: 2, modifiers: [{ group_id: "g", option_id: "o" }, { bad: 1 }], notes: "no garlic" }).items).toHaveLength(1);
    addMockLine(state, "S", { item_id: "i2", quantity: 1 });
    expect(hasMockPending(state, "S")).toBe(true);

    const draft = submitMockDraft(state, "S", { note: "quick" }, "2026-11-19T12:00:00.000Z", "mock-1");

    expect(hasMockPending(state, "S")).toBe(false);
    expect(draft).toMatchObject({ id: "mock-1", mock: true, status: "submitted", branch_id: "b1", table_code: "T4", note: "quick" });
    expect(draft.lines).toEqual([
      { item_id: "i1", name: "Shawarma", quantity: 2, notes: "no garlic" },
      { item_id: "i2", name: "Lemonade", quantity: 1, notes: null },
    ]);
    expect(submitMockDraft(state, "S", {}, "T", "mock-2")).toBeNull();

    expect(orderLineBodies(draft)).toEqual([
      { item_id: "i1", quantity: 2, modifiers: [{ group_id: "g", option_id: "o" }], notes: "no garlic" },
      { item_id: "i2", quantity: 1 },
    ]);

    const waiter = mockWaiterRows(state, "b1");

    expect(waiter).toHaveLength(1);
    expect(waiter[0]).toMatchObject({ id: "mock-1", table_id: "t1", table_code: "T4", status: "submitted", items: [{ item_id: "i1", item_name: "Shawarma", quantity: 2 }, { item_id: "i2" }] });
    expect(mockWaiterRows(state, "b2")).toEqual([]);
    expect(withWaiterRows([{ id: "real" }], waiter).map((row) => row.id)).toEqual(["real", "mock-1"]);
    expect(withWaiterRows({ items: [] }, waiter).items).toHaveLength(1);
    expect(withWaiterRows({ data: { drafts: [] } }, waiter).data.drafts).toHaveLength(1);
    expect(withWaiterRows([], [])).toBeNull();

    const rows = mockSentRows(state, "S");

    expect(rows).toEqual([{ id: "mock-1", status: "submitted", submitted_at: "2026-11-19T12:00:00.000Z", note: "quick", reject_reason: null }]);
    expect(withMockSentRows({ sent_drafts: [{ id: "real" }] }, rows).sent_drafts.map((row) => row.id)).toEqual(["real", "mock-1"]);
    expect(withMockSentRows({ can_order: true }, rows).sent_drafts).toHaveLength(1);
  });

  it("after the convert the pager follows the real order kitchen items", () => {
    const state = seeded();

    addMockLine(state, "S", { item_id: "i1", quantity: 1 });
    submitMockDraft(state, "S", {}, "2026-11-19T12:00:00.000Z", "mock-1");
    markMockConverted(state, "mock-1", { orderId: "o1", orderNo: "17", sendToKitchen: true }, "2026-11-19T12:01:00.000Z");
    expect(mockWaiterRows(state, "b1")).toEqual([]);

    recordTickets(state, { tickets: [{ id: "k1", order_id: "o1", order_no: "17", table_code: "T4", items: [{ id: "x1", name: "Shawarma", quantity: 1, status: "ready" }] }] }, "2026-11-19T12:02:00.000Z");

    const reply = withMockSentRows({ can_order: true, sent_drafts: [] }, mockSentRows(state, "S"));
    const out = enrichSessionReply(state, "S", reply, "2026-11-19T12:03:00.000Z");

    expect(out.sent_drafts[0]).toMatchObject({ id: "mock-1", status: "converted", order_no: "17", order_status: "ready", vibrate: true, items: [{ name: "Shawarma", status: "ready" }] });
  });

  it("a rejected mock draft shows cancelled with its reason", () => {
    const state = seeded();

    addMockLine(state, "S", { item_id: "i1" });
    submitMockDraft(state, "S", {}, "2026-11-19T12:00:00.000Z", "mock-1");
    markMockRejected(state, "mock-1", "  out of stock ");

    const out = enrichSessionReply(state, "S", withMockSentRows({ sent_drafts: [] }, mockSentRows(state, "S")), "T");

    expect(out.sent_drafts[0]).toMatchObject({ status: "rejected", reject_reason: "out of stock", order_status: "cancelled" });
  });

  it("finds the table, its open order and a terminal", () => {
    const floor = { data: { sections: [{ tables: [{ id: "t1", code: "T4", merged_into: null, order: null }, { id: "t2", code: "T5", merged_into: "t1" }, { id: "t3", code: "T6", order: { id: "o9", daily_no: 9, status: "open" } }] }] } };

    expect(findTable(floor, { tableId: "t1" }).id).toBe("t1");
    expect(findTable(floor, { code: "t4" }).id).toBe("t1");
    expect(findTable(floor, { code: "T5" }).id).toBe("t1");
    expect(findTable(floor, { code: "Z" })).toBeNull();
    expect(findTable([{ id: "a", code: "A1" }], { code: "A1" }).id).toBe("a");

    expect(openOrderOf(findTable(floor, { code: "T6" }))).toEqual({ orderId: "o9", orderNo: "9" });
    expect(openOrderOf({ order: { id: "o1", status: "paid" } })).toBeNull();
    expect(openOrderOf({ order: null })).toBeNull();

    expect(pickTerminal([{ terminal_id: "p1", status: "open" }], [{ id: "p2" }])).toBe("p1");
    expect(pickTerminal([], [{ id: "k", kind: "kiosk" }, { id: "r", status: "revoked" }, { id: "p2", status: "active" }])).toBe("p2");
    expect(pickTerminal([], [])).toBeNull();
  });
});
