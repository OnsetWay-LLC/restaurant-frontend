import { describe, expect, it } from "vitest";

import { cardNumberOk, giftCardCharge, giftPaymentBody, identityBody, isNotWired, last4Ok, maskCard, pointsPaymentBody, pointsProblem, pointsValue, roundDown, toBrief, toPreview } from "./loyalty-logic";

const apiError = (status: number, data: unknown) => ({ isAxiosError: true, response: { status, data }, message: "x" });

describe("pos loyalty rules", () => {
  const preview = { min_redeem_points: 500, redeem_multiple: 100, max_points: 2000 };

  it("rounds points down to the multiple", () => {
    expect(roundDown(1250, 100)).toBe(1200);
    expect(roundDown(99, 100)).toBe(0);
    expect(roundDown(7, 0)).toBe(7);
  });

  it("checks typed points against the preview", () => {
    expect(pointsProblem("", preview)).toBe("loyalty.errors.required");
    expect(pointsProblem("1.5", preview)).toBe("loyalty.errors.whole");
    expect(pointsProblem("400", preview)).toBe("loyalty.errors.belowMin");
    expect(pointsProblem("550", preview)).toBe("loyalty.errors.notMultiple");
    expect(pointsProblem("2100", preview)).toBe("loyalty.errors.aboveMax");
    expect(pointsProblem("1500", preview)).toBeNull();
  });

  it("values points in milli", () => {
    expect(pointsValue(1000, 100)).toBe(10_000n);
    expect(pointsValue(150, 100)).toBe(1_500n);
    expect(pointsValue(10, 0)).toBe(0n);
  });

  it("charges min(left, card balance)", () => {
    expect(giftCardCharge(12_500n, "10.000")).toBe(10_000n);
    expect(giftCardCharge(5_000n, "10.000")).toBe(5_000n);
    expect(giftCardCharge(5_000n, "0")).toBe(0n);
    expect(giftCardCharge(null, "10")).toBe(0n);
  });

  it("checks and masks card numbers", () => {
    expect(cardNumberOk("1234 5678 9012")).toBe(true);
    expect(cardNumberOk("1234")).toBe(false);
    expect(maskCard("6012-3456-7890-1234")).toBe("•••• 1234");
    expect(last4Ok("")).toBe(true);
    expect(last4Ok("12a4")).toBe(false);
  });

  it("builds the planned payment bodies", () => {
    expect(identityBody({ pin: " ", phone_last4: "1234" })).toEqual({ phone_last4: "1234" });
    expect(pointsPaymentBody({ terminalId: "t1", points: 1000, value: 10_000n, identity: { pin: "1111", phone_last4: "" } })).toEqual({ terminal_id: "t1", method: "loyalty_points", amount: 10, points: 1000, pin: "1111" });
    expect(giftPaymentBody({ terminalId: "t1", code: "6012 3456 7890", amount: 2_500n, pin: "", shareId: "s1" })).toEqual({ terminal_id: "t1", method: "gift_card", amount: 2.5, gift_card_code: "601234567890", share_id: "s1" });
  });

  it("reads 'not wired' answers", () => {
    expect(isNotWired(apiError(501, {}))).toBe(true);
    expect(isNotWired(apiError(404, { message: "Cannot POST" }))).toBe(true);
    expect(isNotWired(apiError(404, { code: "GIFTCARD_NOT_FOUND", message: "x" }))).toBe(false);
    expect(isNotWired(apiError(400, { code: "VALIDATION_FAILED", errors: [{ field: "method", reasons: ["isIn"] }] }))).toBe(true);
    expect(isNotWired(apiError(400, { code: "VALIDATION_FAILED", errors: [{ field: "amount", reasons: ["min"] }] }))).toBe(false);
    expect(isNotWired(apiError(422, { code: "LOY_NOT_ENROLLED" }))).toBe(false);
  });

  it("reads the customer brief and the preview defensively", () => {
    expect(toBrief({ enrolled: true, tier: { name: "Gold" }, balance: 1200 })).toEqual({ enrolled: true, tier: { name: "Gold" }, balance: 1200, available: null });
    expect(toBrief(null)).toBeNull();

    const parsed = toPreview({ allowed: false, reasons: [{ code: "REDEEM_BELOW_MINIMUM" }, { bad: 1 }], redeem_multiple: "100", max_points: 2000, points_per_unit: 100, max_value: "20.0000" });

    expect(parsed.allowed).toBe(false);
    expect(parsed.reasons).toEqual([{ code: "REDEEM_BELOW_MINIMUM" }]);
    expect(parsed.redeem_multiple).toBe(100);
    expect(parsed.max_value).toBe("20.0000");
  });
});
