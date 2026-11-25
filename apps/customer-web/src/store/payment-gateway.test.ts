import {
  describe,
  expect,
  it,
} from "vitest";

import {
  cardBrand,
  cardLast4,
  cardProblems,
  expiryValid,
  formatCardNumber,
  formatExpiry,
  luhnValid,
  tokenFor,
} from "./payment-gateway";

const NOW = new Date("2026-11-24T12:00:00Z");

describe("the test card form (mock mode)", () => {
  it("brand and grouping as the guest types", () => {
    expect(cardBrand("4242")).toBe("visa");
    expect(cardBrand("5555 5555")).toBe("mastercard");
    expect(cardBrand("2221")).toBe("mastercard");
    expect(cardBrand("3782")).toBe("amex");
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
    expect(formatCardNumber("378282246310005")).toBe("3782 822463 10005");
    expect(formatExpiry("1228")).toBe("12/28");
  });

  it("checks: Luhn, expiry through the end of its month, CVC length by brand, a name", () => {
    expect(luhnValid("4242 4242 4242 4242")).toBe(true);
    expect(luhnValid("4242 4242 4242 4241")).toBe(false);
    expect(expiryValid("11/26", NOW)).toBe(true);
    expect(expiryValid("10/26", NOW)).toBe(false);
    expect(expiryValid("13/27", NOW)).toBe(false);
    expect(cardProblems({ number: "4242424242424242", name: "RAMA", expiry: "12/28", cvc: "123" }, NOW)).toEqual([]);
    expect(cardProblems({ number: "378282246310005", name: "R", expiry: "01/20", cvc: "123" }, NOW)).toEqual(["name", "expiry", "cvc"]);
    expect(cardLast4({ number: "4242 4242 4242 4242", name: "", expiry: "", cvc: "" })).toBe("4242");
  });

  it("the bank simulator's answer → the server mock's token", () => {
    expect(tokenFor("approve")).toBe("tok_success");
    expect(tokenFor("decline")).toBe("tok_declined");
  });
});
