import { describe, expect, it } from "vitest";

import { addCoupon, codeProblem, hasSavings, normalizeCode, orderSignature, promoMode, readPromoResult, readValidate, refusalText, removeCoupon } from "./promo-logic";
import { trimOrders } from "./promo-store";

describe("pos promotions", () => {
  it("coupon codes are trimmed, upper-cased and checked", () => {
    expect(normalizeCode(" ram 10 ")).toBe("RAM10");
    expect(codeProblem("ab")).toBe("short");
    expect(codeProblem("RAM@10")).toBe("format");
    expect(codeProblem("ramadan-10")).toBeNull();
  });

  it("adds a coupon once, at most ten, and removes it", () => {
    expect(addCoupon(["A1B"], "a1b")).toEqual(["A1B"]);
    expect(addCoupon([], "x1y")).toEqual(["X1Y"]);
    expect(addCoupon(Array.from({ length: 10 }, (_, i) => `C${i}X`), "NEW")).toHaveLength(10);
    expect(removeCoupon(["AAA", "BBB"], "aaa")).toEqual(["BBB"]);
  });

  it("reads an apply answer: names, per-promotion totals, coupons and hints", () => {
    const summary = readPromoResult(
      {
        ruleset_version: "rs_12",
        result: {
          applications: [
            { promotion_id: "p1", name_ar: "خصم الغداء", name_en: "Lunch deal", discount_amount: "1.5000" },
            { promotion_id: "p1", name_ar: "خصم الغداء", name_en: "Lunch deal", discount_amount: "0.5000" },
            { promotion_id: "p2", name_ar: "هدية", free_item_value: "2.0000", discount_amount: "0" },
          ],
          coupons: [{ code: "ram10", valid: false, reason_code: "COUPON_EXPIRED", message_ar: "انتهت صلاحية الكوبون" }],
          hints: [{ message_ar: "أضف ٢ دينار لتحصل على خصم ١٠٪", message_en: "Add 2 JOD to get 10% off" }],
          points: { multiplier: "2" },
        },
      },
      "en",
    );

    expect(summary.rulesetVersion).toBe("rs_12");
    expect(summary.promotions).toHaveLength(2);
    expect(summary.promotions[0]).toMatchObject({ name: "Lunch deal", amount: "2.000" });
    expect(summary.promotions[1]?.freeValue).toBe("2.000");
    expect(summary.savings).toBe("2.000");
    expect(summary.coupons[0]).toMatchObject({ code: "RAM10", valid: false, reasonCode: "COUPON_EXPIRED" });
    expect(summary.hints).toEqual(["Add 2 JOD to get 10% off"]);
    expect(summary.pointsMultiplier).toBe("2");
    expect(hasSavings(summary)).toBe(true);
  });

  it("reads the applications list and skips reversed rows", () => {
    const summary = readPromoResult([{ id: "a", name_ar: "عرض", discount_amount: "1.000", status: "pending" }, { id: "b", name_ar: "قديم", discount_amount: "3.000", status: "reversed" }], "ar");

    expect(summary.promotions.map((row) => row.name)).toEqual(["عرض"]);
    expect(summary.savings).toBe("1.000");
  });

  it("an empty answer reads as nothing applied", () => {
    const summary = readPromoResult(null, "en");

    expect(summary.promotions).toEqual([]);
    expect(hasSavings(summary)).toBe(false);
  });

  it("explains a refused coupon in the reader's language", () => {
    const check = readValidate({ code: "COUPON_EXHAUSTED", message: "Coupon exhausted", message_ar: "نفد الكوبون" }, "x1y");
    const translate = (code: string) => (code === "COUPON_EXHAUSTED" ? "This coupon has been used up." : null);

    expect(check.valid).toBe(false);
    expect(refusalText(check, "ar", translate, "fallback")).toBe("نفد الكوبون");
    expect(refusalText(check, "en", translate, "fallback")).toBe("This coupon has been used up.");
    expect(refusalText({ reasonCode: "OTHER", messageAr: null, message: null }, "en", translate, "fallback")).toBe("fallback");
    expect(readValidate({ valid: true, discount: "1.000" }, "abc").valid).toBe(true);
  });

  it("the signature changes only with the basket", () => {
    const order = { id: "o", customer_id: null, order_type: "dine_in", lines: [{ id: "l1", item_id: "i", quantity: "1.000", status: "active" }] };

    expect(orderSignature(order)).toBe(orderSignature({ ...order }));
    expect(orderSignature(order)).not.toBe(orderSignature({ ...order, lines: [{ ...order.lines[0]!, quantity: "2.000" }] }));
    expect(orderSignature({ ...order, lines: [{ ...order.lines[0]!, status: "voided" }] })).toBe("o||dine_in|");
  });

  it("offline / local orders never call the server", () => {
    const base = { orderId: "o", offline: false, local: false, hasLines: true, editable: true };

    expect(promoMode(base)).toBe("live");
    expect(promoMode({ ...base, offline: true })).toBe("offline");
    expect(promoMode({ ...base, local: true })).toBe("local");
    expect(promoMode({ ...base, editable: false })).toBe("readonly");
    expect(promoMode({ ...base, hasLines: false })).toBe("none");
  });

  it("keeps the newest orders on the device", () => {
    const kept = trimOrders({ a: { coupons: [], last: null, at: 1 }, b: { coupons: [], last: null, at: 3 }, c: { coupons: [], last: null, at: 2 } }, 2);

    expect(Object.keys(kept).sort()).toEqual(["b", "c"]);
  });
});
