import {
  describe,
  expect,
  it,
} from "vitest";

import {
  asList,
  linesText,
  ringCounts,
  ringDue,
  type WaiterRequest,
} from "./qr-api";

const call = (id: string, status: WaiterRequest["status"], ring_count: number, ringing = true): WaiterRequest => ({ id, table_id: "t", type: "need_service", sub_type: null, note: null, status, press_count: 1, created_at: "", ring_count, ringing });

describe("service calls ring (C1 §8)", () => {
  it("rings for a new waiting call or a raised ring counter", () => {
    const before = ringCounts([call("a", "pending", 1)]);

    expect(ringDue(before, [call("a", "pending", 1)])).toBe(false);
    expect(ringDue(before, [call("a", "pending", 2)])).toBe(true);
    expect(ringDue(before, [call("a", "pending", 1), call("b", "pending", 0)])).toBe(true);
  });

  it("stays quiet once someone took it or the server stopped ringing", () => {
    expect(ringDue(new Map(), [call("a", "acknowledged", 3)])).toBe(false);
    expect(ringDue(new Map(), [call("a", "pending", 40, false)])).toBe(false);
  });

  it("says what the table asked for", () => {
    expect(linesText([{ code: "n", names: { ar: "مناديل", en: "Napkins" }, icon_key: null, quantity: 2 }, { code: "w", names: { en: "Water" }, icon_key: null, quantity: 1 }], "en")).toBe("2 × Napkins, Water");
    expect(linesText(undefined, "ar")).toBe("");
  });

  it("the waiter lists read plain (Q1 §2) or wrapped", () => {
    expect(asList([{ id: 1 }])).toHaveLength(1);
    expect(asList({ requests: [{ id: 1 }] })).toHaveLength(1);
  });
});
