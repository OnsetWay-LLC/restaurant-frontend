import { describe, expect, it } from "vitest";

import { badPicks, effectiveMethod, effectsFrom, needsReturnCustomer, needsReturnReference, openLines, originalMethod, returnLines, returnableFrom } from "./returns";

import { holdFromError, holdTime, isBlacklistBlocked, readCustomerWarning, readHold } from "./table-hold";

const data = returnableFrom({
  refundable: true,
  grand_total: "20.000",
  refunded_total: "5.000",
  remaining: "15.000",
  lines: [
    { line_id: "a", name: "Burger", sold_quantity: "2", returned_quantity: "1", returnable_quantity: "1", line_total: "10.000" },
    { line_id: "b", name: "Cola", sold_quantity: "1", returned_quantity: "1", returnable_quantity: "0", line_total: "2.000" },
  ],
  payments: [
    { id: "p1", method: "cash", amount: "5.000" },
    { id: "p2", method: "card", amount: "15.000" },
  ],
  settings: { auto_restock: true, default_disposition: "waste", waste_reason_codes: ["quality_issue"] },
});

describe("returns (N4 RET)", () => {
  it("reads the returnable view", () => {
    expect(data.settings.default_disposition).toBe("waste");
    expect(data.settings.waste_reason_codes).toEqual(["quality_issue"]);
    expect(openLines(data.lines).map((line) => line.line_id)).toEqual(["a"]);
  });

  it("original = the biggest payment's method", () => {
    expect(originalMethod(data.payments)).toBe("card");
    expect(effectiveMethod("cash", data.payments)).toBe("cash");
    expect(needsReturnReference("original", data.payments)).toBe(true);
    expect(needsReturnReference("cash", data.payments)).toBe(false);
    expect(needsReturnCustomer("store_credit")).toBe(true);
  });

  it("builds lines with an explicit disposition only when chosen", () => {
    expect(returnLines(data.lines, { a: "1", b: "1" }, { a: "" })).toEqual([{ line_id: "a", quantity: 1 }]);
    expect(returnLines(data.lines, { a: "0.5" }, { a: "none" })).toEqual([{ line_id: "a", quantity: 0.5, disposition: "none" }]);
    expect(returnLines(data.lines, { a: "2" }, {})).toEqual([]);
    expect([...badPicks(data.lines, { a: "2", b: "" })]).toEqual(["a"]);
  });

  it("reads return effects", () => {
    const effects = effectsFrom({
      effects: { stock_status: "failed", restocked_cost: "0.0000", waste_cost: "1.2000", drawer_cash_out: "5.0000", drawer_expected_after: "95.0000", drawer_shortfall: true },
      lines: [{ item_name: "Burger", quantity: "1", disposition: "waste" }],
    });

    expect(effects?.stockStatus).toBe("failed");
    expect(effects?.drawerShortfall).toBe(true);
    expect(effects?.lines[0]?.disposition).toBe("waste");
    expect(effectsFrom(null)).toBeNull();
  });
});

describe("table hold + blocked customer (X1)", () => {
  it("reads the hold in its likely shapes", () => {
    expect(readHold(null)).toBeNull();
    expect(readHold({ reservation_id: "r1", reserved_from: "2026-11-10T19:00:00Z", guest_name: "Sara", party_size: 4 })).toEqual({ reservationId: "r1", from: "2026-11-10T19:00:00Z", guestName: "Sara", guests: 4 });
    expect(readHold({ reservation: { id: "r2", starts_at: "2026-11-10T20:00:00Z" } })?.reservationId).toBe("r2");
    expect(holdFromError({ code: "POS_TABLE_RESERVED", table_hold: { reserved_from: "2026-11-10T19:00:00Z" } }).from).toBe("2026-11-10T19:00:00Z");
    expect(holdTime({ from: "nope" }, "en")).toBeNull();
  });

  it("reads the customer warning and blocked methods", () => {
    expect(readCustomerWarning("POS_CUSTOMER_BLACKLISTED")).toEqual({ code: "POS_CUSTOMER_BLACKLISTED", message: null });
    expect(readCustomerWarning({ code: "X", message: "Bounced cheque" })?.message).toBe("Bounced cheque");
    expect(readCustomerWarning(null)).toBeNull();
    expect(isBlacklistBlocked("cheque")).toBe(true);
    expect(isBlacklistBlocked("cash")).toBe(false);
  });
});
