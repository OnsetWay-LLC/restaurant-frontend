import { describe, expect, it } from "vitest";

import { capacityVerdict, discountBase, readCapacity, requestedMilli } from "./capacity-logic";

describe("pos discount room", () => {
  it("reads the capacity answer loosely", () => {
    const capacity = readCapacity({ remaining: "4.500", cap_amount: "10", used: "5.5", manual_discount_mode: "allow_free" });

    expect(capacity).toMatchObject({ remaining: "4.500", cap: "10", used: "5.5", mode: "allow_free", promoActive: false, manualBlocked: false });
    expect(readCapacity({ data: { available_amount: 3 } }).remaining).toBe("3");
    expect(readCapacity({}).remaining).toBeNull();
    expect(readCapacity({ promotions: [{}], manual_discount_mode: "nope" })).toMatchObject({ promoActive: true, mode: null });
  });

  it("works out what the typed discount is worth", () => {
    expect(requestedMilli("amount", 2_500n, null)).toBe(2_500n);
    expect(requestedMilli("percent", 10_000n, "20.000")).toBe(2_000n);
    expect(requestedMilli("percent", 10_000n, null)).toBeNull();
    expect(requestedMilli("amount", null, "1")).toBeNull();
  });

  it("says whether the discount fits", () => {
    const room = readCapacity({ remaining: "5", manual_discount_mode: "allow_free" });

    expect(capacityVerdict(null, 9_000n)).toBe("ok");
    expect(capacityVerdict(room, 5_000n)).toBe("ok");
    expect(capacityVerdict(room, 5_001n)).toBe("over");
    expect(capacityVerdict(readCapacity({ remaining: "0" }), null)).toBe("over");
    expect(capacityVerdict(readCapacity({ manual_discount_mode: "block_manual_when_promo", has_promotion: true }), 1n)).toBe("blocked");
    expect(capacityVerdict(readCapacity({ manual_discount_mode: "block_manual_when_promo" }), 1n)).toBe("ok");
    expect(capacityVerdict(readCapacity({ manual_discount_mode: "allow_with_approval", has_promotion: true }), 1n)).toBe("approval");
    expect(capacityVerdict(readCapacity({ manual_allowed: false }), 1n)).toBe("blocked");
  });

  it("takes a percent from the line or the order", () => {
    const order = { totals: { subtotal: "30.000" }, lines: [{ id: "l", unit_price: "2.500", modifiers_total: "0.500", quantity: "2" }] };

    expect(discountBase(order)).toBe("30.000");
    expect(discountBase(order, "l")).toBe("6.000");
    expect(discountBase(order, "missing")).toBeNull();
  });
});
