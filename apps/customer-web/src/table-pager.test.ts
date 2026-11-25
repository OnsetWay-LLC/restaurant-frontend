import {
  describe,
  expect,
  it,
} from "vitest";

import {
  batchesToAlert,
  batchItems,
  batchStage,
  batchStageIndex,
  fastPollMs,
  itemChipKey,
  loadAlerted,
  readyBatchIds,
  saveAlerted,
  serverTracksKitchen,
  stageLineKey,
  tableBatches,
  type TableBatch,
  rememberSentItems,
  sentItemsFor,
  withSentItems,
} from "./table-pager-logic";

import {
  DEMO_TIMES,
  demoBatch,
  pagerDemoAllowed,
} from "./table-pager-demo";

const row = (over: Partial<TableBatch>): TableBatch => ({ id: "b1", status: "submitted", submitted_at: "2026-11-19T11:00:00Z", reject_reason: null, ...over });

describe("a batch's stage", () => {
  it("follows the draft when the server sends no kitchen status (today)", () => {
    expect(batchStage(row({ status: "submitted" }))).toBe("waiter");
    expect(batchStage(row({ status: "converting" }))).toBe("waiter");
    expect(batchStage(row({ status: "converted" }))).toBe("kitchen");
    expect(batchStage(row({ status: "rejected" }))).toBe("refused");
  });

  it("follows the kitchen's status when present", () => {
    expect(batchStage(row({ status: "converted", order_status: "accepted" }))).toBe("accepted");
    expect(batchStage(row({ status: "converted", order_status: "in_kitchen" }))).toBe("kitchen");
    expect(batchStage(row({ status: "converted", order_status: "ready" }))).toBe("ready");
    expect(batchStage(row({ status: "converted", order_status: "served" }))).toBe("served");
    expect(batchStage(row({ status: "converted", order_status: "cancelled" }))).toBe("cancelled");
  });

  it("falls back to the draft for a null or unknown kitchen status", () => {
    expect(batchStage(row({ status: "submitted", order_status: null }))).toBe("waiter");
    expect(batchStage(row({ status: "converted", order_status: "teleported" }))).toBe("kitchen");
  });

  it("lights the bar's steps, none when stopped", () => {
    expect(["waiter", "accepted", "kitchen", "ready", "served", "refused", "cancelled"].map((stage) => batchStageIndex(stage as never))).toEqual([0, 1, 1, 2, 3, -1, -1]);
  });

  it("gives the refusal its reason when there is one", () => {
    expect(stageLineKey("refused", "Out of stock")).toBe("tracker.line.refusedReason");
    expect(stageLineKey("refused", "  ")).toBe("tracker.line.refused");
    expect(stageLineKey("ready", null)).toBe("tracker.line.ready");
  });
});

describe("the server tracks the kitchen", () => {
  it("once any batch carries order_status, even null", () => {
    expect(serverTracksKitchen([row({})])).toBe(false);
    expect(serverTracksKitchen([row({}), row({ order_status: null })])).toBe(true);
    expect(serverTracksKitchen([])).toBe(false);
  });
});

describe("items", () => {
  it("maps each status to its chip, unknown → waiting", () => {
    expect(itemChipKey("cooking")).toBe("tracker.item.cooking");
    expect(itemChipKey("served")).toBe("tracker.item.served");
    expect(itemChipKey("bumped")).toBe("tracker.item.waiting");
  });

  it("keeps named items with a whole quantity", () => {
    expect(batchItems(row({ items: [{ name: " Tea ", quantity: 2.4, status: "ready", notes: " " }, { name: "", quantity: 1, status: "ready" }] }))).toEqual([{ name: "Tea", quantity: 2, status: "ready", notes: null }]);
    expect(batchItems(row({}))).toEqual([]);
  });
});

describe("the table's batches", () => {
  const now = Date.parse("2026-11-19T12:00:00Z");

  it("shows sent ones of the last 12 h, newest first", () => {
    const rows = [
      row({ id: "old", submitted_at: "2026-11-18T09:00:00Z" }),
      row({ id: "a", submitted_at: "2026-11-19T10:00:00Z" }),
      row({ id: "b", submitted_at: "2026-11-19T11:30:00Z" }),
      row({ id: "gone", status: "abandoned", submitted_at: "2026-11-19T11:40:00Z" }),
    ];

    expect(tableBatches(rows, now).map((r) => r.id)).toEqual(["b", "a"]);
  });
});

describe("ring once per batch", () => {
  it("rings for a ready batch that didn't ring before", () => {
    const rows = [row({ id: "a", order_status: "ready" }), row({ id: "b", order_status: "in_kitchen" }), row({ id: "c", order_status: "ready" })];

    expect(batchesToAlert(rows, new Set(["c"]))).toEqual(["a"]);
    expect(readyBatchIds(rows)).toEqual(["a", "c"]);
  });

  it("rings when the server asks to vibrate, never for a stopped batch", () => {
    expect(batchesToAlert([row({ order_status: "in_kitchen", vibrate: true })], new Set())).toEqual(["b1"]);
    expect(batchesToAlert([row({ order_status: "cancelled", vibrate: true })], new Set())).toEqual([]);
  });

  it("remembers rung batches per session and survives broken storage", () => {
    const data = new Map<string, string>();
    const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };

    saveAlerted("s1", new Set(["a", "b"]), store);
    expect([...loadAlerted("s1", store)]).toEqual(["a", "b"]);
    expect(loadAlerted("s2", store).size).toBe(0);

    const broken = { getItem: () => { throw new Error("off"); }, setItem: () => { throw new Error("off"); } };

    expect(loadAlerted("s1", broken).size).toBe(0);
    expect(() => saveAlerted("s1", new Set(["a"]), broken)).not.toThrow();
    data.set("mr.pager.alerted.s3", "not json");
    expect(loadAlerted("s3", store).size).toBe(0);
  });
});

describe("asking the server", () => {
  it("fast on the order screen, or while a tracked batch is on its way", () => {
    expect(fastPollMs(true, [])).toBe(4000);
    expect(fastPollMs(false, [row({ order_status: "in_kitchen" })])).toBe(5000);
    expect(fastPollMs(false, [row({ status: "converted" })])).toBeNull();
    expect(fastPollMs(false, [row({ order_status: "served" })])).toBeNull();
  });
});

describe("the demo", () => {
  const names = ["A", "B", "C"] as const;

  it("only in dev / gateway builds with ?pager=demo", () => {
    expect(pagerDemoAllowed("?pager=demo", { DEV: true })).toBe(true);
    expect(pagerDemoAllowed("?pager=demo", { DEV: false, MODE: "gateway" })).toBe(true);
    expect(pagerDemoAllowed("?pager=demo", { DEV: false, MODE: "production" })).toBe(false);
    expect(pagerDemoAllowed("?pager=other", { DEV: true })).toBe(false);
  });

  it("walks every stage in order", () => {
    const stageAt = (ms: number) => batchStage(demoBatch(ms, 0, names));

    expect(stageAt(0)).toBe("waiter");
    expect(stageAt(DEMO_TIMES.kitchen)).toBe("kitchen");
    expect(stageAt(DEMO_TIMES.ready)).toBe("ready");
    expect(stageAt(DEMO_TIMES.served)).toBe("served");
    expect(serverTracksKitchen([demoBatch(0, 0, names)])).toBe(true);
  });

  it("readies the items one by one", () => {
    const statuses = (ms: number) => demoBatch(ms, 0, names).items!.map((item) => item.status);

    expect(statuses(DEMO_TIMES.kitchen)).toEqual(["cooking", "cooking", "waiting"]);
    expect(statuses(DEMO_TIMES.firstReady)).toEqual(["ready", "cooking", "cooking"]);
    expect(statuses(DEMO_TIMES.secondReady)).toEqual(["ready", "ready", "cooking"]);
    expect(statuses(DEMO_TIMES.ready)).toEqual(["ready", "ready", "ready"]);
    expect(statuses(DEMO_TIMES.served)).toEqual(["served", "served", "served"]);
  });
});

describe("the items this phone sent (server doesn't list them yet)", () => {
  const memory = new Map<string, string>();
  const store = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => void memory.set(key, value) };
  const at = Date.parse("2026-11-19T12:00:00Z");

  it("finds the order sent at about the same time", () => {
    rememberSentItems("s1", [{ name: "Shish", quantity: 3 }], at, store);

    expect(sentItemsFor("s1", "2026-11-19T12:00:40Z", store)).toEqual([{ name: "Shish", quantity: 3 }]);
    expect(sentItemsFor("s1", "2026-11-19T12:10:00Z", store)).toEqual([]);
  });

  it("shows them at the order's stage, the server's own items win", () => {
    const kitchen = withSentItems<TableBatch>({ id: "a", status: "converted", submitted_at: null, reject_reason: null }, [{ name: "Shish", quantity: 3 }]);

    expect(kitchen.items?.[0]).toMatchObject({ name: "Shish", quantity: 3, status: "cooking" });

    const own = { id: "b", status: "converted", submitted_at: null, reject_reason: null, items: [{ name: "Fattoush", quantity: 1, status: "ready" as const }] };

    expect(withSentItems(own, [{ name: "Shish", quantity: 3 }]).items?.[0]?.name).toBe("Fattoush");
  });
});

