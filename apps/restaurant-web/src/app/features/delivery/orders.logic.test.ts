import {
  describe,
  expect,
  it,
} from "vitest";

import {
  boardOrders,
  createBody,
  createProblems,
  EMPTY_CREATE,
  groupByStatus,
  mapCandidates,
  mapDispatchBoard,
  mapGeocode,
  mapOrder,
  mapProofStatus,
  mapSuggestions,
  mapTrackingLink,
  minutesPastPromise,
  needsLateAddressPermission,
  orderActions,
  slaOf,
  validPromiseMinutes,
} from "./orders/orders-logic";

const ALL = { manage: true, force: true, promise: true, assign: true, lateAddress: true };
const NONE = { manage: false, force: false, promise: false, assign: false, lateAddress: false };

describe("delivery orders — mapping", () => {
  it("reads an order with driver, address, history and attempts", () => {
    const order = mapOrder({
      id: "o1",
      order_no: "DLV-0001",
      status: "out_for_delivery",
      recipient_name: "Sara",
      recipient_phone: "0790000000",
      address: { line1: "Main st", area: "Abdoun", lat: "31.9", lng: 35.8 },
      driver: { id: "d1", name: "Ali" },
      attempts: [{}, {}],
      sla_status: "breached",
      history: [{ id: "h1", from: "picked_up", to: "out_for_delivery", occurred_at: "2026-11-10T10:00:00Z", reason: null }],
    });

    expect(order.orderNo).toBe("DLV-0001");
    expect(order.address).toEqual({ line1: "Main st", area: "Abdoun", lat: 31.9, lng: 35.8 });
    expect(order.driver?.name).toBe("Ali");
    expect(order.attempts).toBe(2);
    expect(order.sla).toBe("late");
    expect(order.history).toHaveLength(1);
  });

  it("falls back for an unknown status and no driver", () => {
    const order = mapOrder({ id: "x", status: "weird" });

    expect(order.status).toBe("new");
    expect(order.driver).toBeNull();
    expect(order.address).toBeNull();
  });

  it("maps SLA words", () => {
    expect(slaOf("on_time")).toBe("on_time");
    expect(slaOf("at_risk")).toBe("at_risk");
    expect(slaOf("late")).toBe("late");
    expect(slaOf(null)).toBe("none");
  });

  it("reads the board flat, grouped by status, or in columns", () => {
    expect(boardOrders([{ id: "1", status: "new" }])).toHaveLength(1);
    expect(boardOrders({ items: [{ id: "1", status: "new" }] })).toHaveLength(1);

    const grouped = boardOrders({ new: [{ id: "1" }], preparing: [{ id: "2" }] });

    expect(grouped.map((order) => order.status)).toEqual(["new", "preparing"]);
    expect(boardOrders({ columns: { a: [{ id: "1", status: "assigned" }] } })[0]?.status).toBe("assigned");
  });

  it("groups by status, ignoring columns not shown", () => {
    const groups = groupByStatus([mapOrder({ id: "1", status: "new" }), mapOrder({ id: "2", status: "delivered" })], ["new"]);

    expect(groups.new).toHaveLength(1);
    expect(groups.delivered).toHaveLength(0);
  });
});

describe("delivery orders — actions", () => {
  it("offers the next step only", () => {
    expect(orderActions({ status: "new", driver: null }, ALL).transitions).toEqual(["confirmed"]);
    expect(orderActions({ status: "assigned", driver: { id: "d", name: "A", phone: null } }, ALL).transitions).toEqual(["picked_up"]);
    expect(orderActions({ status: "ready_for_dispatch", driver: null }, ALL).transitions).toEqual([]);
  });

  it("fails only on the road, decides only after a failure", () => {
    expect(orderActions({ status: "out_for_delivery", driver: null }, ALL).fail).toBe(true);
    expect(orderActions({ status: "preparing", driver: null }, ALL).fail).toBe(false);
    expect(orderActions({ status: "failed_delivery", driver: null }, ALL).decide).toBe(true);
  });

  it("finished orders take nothing", () => {
    const done = orderActions({ status: "delivered", driver: null }, ALL);

    expect(done.cancel || done.force || done.adjustPromise || done.changeAddress || done.transitions.length > 0).toBe(false);
  });

  it("late address change needs its own permission", () => {
    expect(needsLateAddressPermission("out_for_delivery")).toBe(true);
    expect(orderActions({ status: "out_for_delivery", driver: null }, { ...ALL, lateAddress: false }).changeAddress).toBe(false);
    expect(orderActions({ status: "preparing", driver: null }, { ...ALL, lateAddress: false }).changeAddress).toBe(true);
  });

  it("assign / unassign / reject follow the driver", () => {
    expect(orderActions({ status: "ready_for_dispatch", driver: null }, ALL).assign).toBe(true);

    const assigned = orderActions({ status: "assigned", driver: { id: "d", name: "A", phone: null } }, ALL);

    expect(assigned.assign).toBe(false);
    expect(assigned.unassign && assigned.reject).toBe(true);
  });

  it("nothing without permissions", () => {
    const none = orderActions({ status: "new", driver: null }, NONE);

    expect(Object.values(none).every((value) => (Array.isArray(value) ? value.length === 0 : value === false))).toBe(true);
  });
});

describe("delivery orders — create form", () => {
  const filled = { ...EMPTY_CREATE, branchId: "b1", line1: "Main st", lat: "31.9", lng: "35.8", recipientName: "Sara", recipientPhone: "+962 790000000", subtotal: "10.5" };

  it("needs a placed address (lat/lng)", () => {
    expect(createProblems({ ...filled, lat: "" }).address).toBe("location");
    expect(createProblems({ ...filled, line1: "" }).address).toBe("address");
    expect(createProblems({ ...filled, line1: "", addressId: "a1" }).address).toBeUndefined();
  });

  it("checks phone and amounts", () => {
    expect(createProblems({ ...filled, recipientPhone: "12" }).recipientPhone).toBe("phone");
    expect(createProblems({ ...filled, subtotal: "1.23456" }).subtotal).toBe("amount");
    expect(createProblems(filled)).toEqual({});
  });

  it("sends the free address or the saved one", () => {
    expect(createBody(filled)).toEqual({
      branch_id: "b1",
      recipient_name: "Sara",
      recipient_phone: "+962 790000000",
      subtotal: "10.5",
      discount_total: "0",
      payment_mode: "cod_cash",
      source: "back_office",
      address: { line1: "Main st", lat: 31.9, lng: 35.8 },
    });

    const saved = createBody({ ...filled, customerId: "c1", addressId: "a1" });

    expect(saved.address_id).toBe("a1");
    expect(saved.customer_id).toBe("c1");
    expect(saved.address).toBeUndefined();
  });
});

describe("delivery orders — promise", () => {
  it("minutes past the promise", () => {
    expect(minutesPastPromise("2026-11-10T10:00:00Z", Date.parse("2026-11-10T10:15:00Z"))).toBe(15);
    expect(minutesPastPromise(null, 0)).toBeNull();
  });

  it("adds 1–240 whole minutes", () => {
    expect(validPromiseMinutes("10")).toBe(10);
    expect(validPromiseMinutes("0")).toBeNull();
    expect(validPromiseMinutes("2.5")).toBeNull();
    expect(validPromiseMinutes("500")).toBeNull();
  });
});

describe("dispatch + map replies", () => {
  it("reads candidates", () => {
    expect(mapCandidates([{ driver_id: "d1", driver_name: "Ali", distance_m: 2500, active_orders: 1, max_concurrent_orders: 2 }])).toEqual([
      { driverId: "d1", name: "Ali", distanceKm: 2.5, etaMinutes: null, activeOrders: 1, capacity: 2 },
    ]);
  });

  it("reads suggestions with orders or only ids", () => {
    const [group] = mapSuggestions({ groups: [{ driver_id: "d1", orders: [{ id: "o1", order_no: "N1" }], order_ids: ["o1", "o2"] }] });

    expect(group?.orders.map((order) => order.id)).toEqual(["o1", "o2"]);
    expect(group?.driverId).toBe("d1");
  });

  it("reads the dispatch board", () => {
    const board = mapDispatchBoard({ unassigned: [{ id: "o1", status: "ready_for_dispatch" }], drivers: [{ driver_id: "d1", name: "Ali", orders: [{ id: "o2", status: "assigned" }] }] });

    expect(board.unassigned).toHaveLength(1);
    expect(board.drivers[0]?.orders).toHaveLength(1);
  });

  it("reads geocode results and the limited flag", () => {
    const reply = mapGeocode({ results: [{ label: "A", lat: 1, lng: 2 }, { label: "bad" }], limited: true });

    expect(reply.results).toHaveLength(1);
    expect(reply.limited).toBe(true);
  });

  it("reads the tracking link and the proof status", () => {
    expect(mapTrackingLink({ url: "https://x/track/t", expires_at: "2026-11-10" })?.url).toBe("https://x/track/t");
    expect(mapTrackingLink({})).toBeNull();
    expect(mapProofStatus({ policy: "otp", satisfied: false, evidence: [{ kind: "photo" }] })).toEqual({ policy: "otp", satisfied: false, evidence: ["photo"] });
  });
});
