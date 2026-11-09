import { describe, expect, it } from "vitest";

import { changeFor, denominationsTotal, formatQuantity, isSettled, latinDigits, milliToString, parseAmount, remaining, toMilli } from "./money";

describe("pos money", () => {
  it("reads server strings as thousandths", () => {
    expect(toMilli("12.5000")).toBe(12500n);
    expect(toMilli("0.0005")).toBe(1n);
    expect(toMilli("-3.25")).toBe(-3250n);
    expect(toMilli("abc")).toBeNull();
    expect(milliToString(12500n)).toBe("12.500");
    expect(milliToString(-5n)).toBe("-0.005");
  });

  it("parses typed amounts, Arabic digits too", () => {
    expect(latinDigits("١٢٫٥")).toBe("12.5");
    expect(parseAmount("١٢٫٥")).toBe(12500n);
    expect(parseAmount("1.2345")).toBeNull();
    expect(parseAmount("-1")).toBeNull();
  });

  it("left to pay and the 0.010 margin", () => {
    expect(remaining("10.000", "4.500")).toBe(5500n);
    expect(remaining(null, "1")).toBeNull();
    expect(isSettled(10n)).toBe(true);
    expect(isSettled(-10n)).toBe(true);
    expect(isSettled(11n)).toBe(false);
  });

  it("change to show for cash", () => {
    expect(changeFor(20000n, 12750n)).toBe(7250n);
    expect(changeFor(10000n, 12750n)).toBe(0n);
    expect(changeFor(null, 100n)).toBe(0n);
  });

  it("quantities and drawer counts", () => {
    expect(formatQuantity("2.000")).toBe("2");
    expect(formatQuantity("1.500")).toBe("1.5");
    expect(
      denominationsTotal([
        { denomination: "20", count: "3" },
        { denomination: "0.5", count: "10" },
        { denomination: "1", count: "x" },
      ]),
    ).toBe(65000n);
  });
});
