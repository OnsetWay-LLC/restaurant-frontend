import {
  describe,
  expect,
  it,
} from "vitest";

import {
  mapPosition,
  mapSettlement,
  positiveAmount,
  rowsOf,
  settlementProblems,
  varianceOf,
  varianceTone,
} from "./driver-cash/driver-cash-logic";

describe("driver cash", () => {
  it("variance = handed over − expected, exactly", () => {
    expect(varianceOf("100.0000", "99.9000")).toBe("-0.1000");
    expect(varianceOf("0.1", "0.3")).toBe("0.2000");
    expect(varianceOf(null, "1")).toBeNull();
  });

  it("variance tone", () => {
    expect(varianceTone("-0.1000")).toBe("short");
    expect(varianceTone("0.5000")).toBe("over");
    expect(varianceTone("0.0000")).toBe("none");
    expect(varianceTone(null)).toBe("none");
  });

  it("reads a position with any of the usual names", () => {
    expect(mapPosition({ float_issued: "20.0000", cash_collected: "55.5000", handed_over: "10", expected_cash: "65.5000", open_orders: 2 })).toEqual({
      float: "20.0000",
      collected: "55.5000",
      handedOver: "10",
      expected: "65.5000",
      openOrders: 2,
    });
  });

  it("reads a settlement and computes a missing variance", () => {
    const row = mapSettlement({ id: "s1", driver: { name: "Ali" }, expected_amount: "50", handed_over: "45", journal_entry_id: "je" });

    expect(row.driverName).toBe("Ali");
    expect(row.variance).toBe("-5.0000");
    expect(row.status).toBe("posted");
    expect(row.posted).toBe(true);
    expect(mapSettlement({ id: "s2", status: "reversed" }).status).toBe("reversed");
  });

  it("a gap needs a reason", () => {
    const base = { driverId: "d", branchId: "b", handedOver: "45", reason: "" };

    expect(settlementProblems(base, "50").reason).toBe("reason");
    expect(settlementProblems({ ...base, reason: "short" }, "50")).toEqual({});
    expect(settlementProblems({ ...base, handedOver: "50" }, "50.0000")).toEqual({});
    expect(settlementProblems({ ...base, handedOver: "x" }, "50").handedOver).toBe("amount");
  });

  it("amount and rows helpers", () => {
    expect(positiveAmount("0")).toBe(false);
    expect(positiveAmount("1,5")).toBe(true);
    expect(rowsOf({ items: [1] })).toEqual([1]);
    expect(rowsOf(null)).toEqual([]);
  });
});
