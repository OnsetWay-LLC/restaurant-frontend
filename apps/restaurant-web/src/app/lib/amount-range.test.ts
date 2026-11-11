import {
  describe,
  expect,
  it,
} from "vitest";

import {
  amountInRange,
  entryTotalInRange,
} from "./amount-range";

import {
  toUnits,
} from "./money";

describe("amount range (P2 AMOUNT_OUT_OF_RANGE)", () => {
  it("allows up to 999,999,999,999.9999 either sign", () => {
    expect(amountInRange("999999999999.9999")).toBe(true);
    expect(amountInRange("999999999999,9999")).toBe(true);
    expect(amountInRange("1000000000000")).toBe(false);
    expect(amountInRange("-1000000000000")).toBe(false);
    expect(amountInRange(1e14)).toBe(false);
  });

  it("leaves unreadable or empty values to the other checks", () => {
    expect(amountInRange("")).toBe(true);
    expect(amountInRange("abc")).toBe(true);
    expect(amountInRange(null)).toBe(true);
  });

  it("an entry total may reach 99,999,999,999,999.9999", () => {
    expect(entryTotalInRange(toUnits("99999999999999.9999")!)).toBe(true);
    expect(entryTotalInRange(toUnits("100000000000000")!)).toBe(false);
  });
});
