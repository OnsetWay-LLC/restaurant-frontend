import { describe, expect, it } from "vitest";

import { houseAccountNotice, isHouseAccountError } from "./house-account";

describe("house account (SAL §12)", () => {
  it("only speaks for on account", () => {
    expect(houseAccountNotice("cash", false, true)).toBeNull();
    expect(houseAccountNotice("credit", false, false)).toBeNull();
  });

  it("blocks offline, then asks for a customer, then explains", () => {
    expect(houseAccountNotice("on_account", true, true)).toBe("offline");
    expect(houseAccountNotice("on_account", false, false)).toBe("needsCustomer");
    expect(houseAccountNotice("on_account", false, true)).toBe("houseAccount");
  });

  it("knows the corporate credit refusals", () => {
    expect(isHouseAccountError("SAL_CUSTOMER_ON_HOLD")).toBe(true);
    expect(isHouseAccountError("CREDIT_LIMIT_EXCEEDED")).toBe(true);
    expect(isHouseAccountError("VALIDATION")).toBe(false);
    expect(isHouseAccountError(null)).toBe(false);
  });
});
