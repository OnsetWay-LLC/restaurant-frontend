import { describe, expect, it } from "vitest";

import { allowedDispositions, amountDue, appendNote, approvalPermissionFor, countdown, courseSummary, defaultDisposition, holdBody, holdFireAt, holdState, isApproverRetry, isGiftLine, modifierEditRule, refundRequestLines, selectionFromModifiers, sendableLines, splitParts, swapRule, undoLeft } from "./pos-logic";
import type { OrderDetail, SnapshotLine } from "./pos-types";

describe("pos rules", () => {
  it("maps approval answers to the approver permission", () => {
    expect(approvalPermissionFor("DISCOUNT_APPROVAL_REQUIRED")).toBe("pos.discount.approve");
    expect(approvalPermissionFor("CREDIT_LIMIT_EXCEEDED")).toBe("pos.credit.override");
    expect(approvalPermissionFor("POS_CHEQUE_APPROVAL_REQUIRED")).toBe("pos.cheque.approve");
    expect(approvalPermissionFor("POS_ORDER_NOT_FOUND")).toBeNull();
    expect(isApproverRetry("INVALID_PIN")).toBe(true);
    expect(isApproverRetry("POS_ORDER_NOT_FOUND")).toBe(false);
  });

  it("bill amount = payable_total once frozen, else grand_total", () => {
    const base = { payable_total: null, totals: { grand_total: "9.000" } } as unknown as OrderDetail;

    expect(amountDue(base)).toBe("9.000");
    expect(amountDue({ ...base, payable_total: "8.500" })).toBe("8.500");
  });

  it("undo button lives 10 seconds", () => {
    expect(undoLeft(1000, 5000)).toBe(6000);
    expect(undoLeft(1000, 20000)).toBe(0);
    expect(undoLeft(null, 1)).toBe(0);
  });

  it("refund lines keep valid picks only", () => {
    const lines = [
      { id: "a", quantity: "2.000", status: "active" },
      { id: "b", quantity: "1.000", status: "active" },
    ] as SnapshotLine[];

    expect(refundRequestLines(lines, { a: "1", b: "3" })).toEqual([{ line_id: "a", quantity: 1 }]);
  });

  it("split parts drop empty parts", () => {
    expect(splitParts({ x: 1, y: 2, z: 0 }, 3, (part) => `P${part}`)).toEqual([
      { label: "P1", lines: [{ line_id: "x" }] },
      { label: "P2", lines: [{ line_id: "y" }] },
    ]);
  });
});

describe("W2 line rules", () => {
  const NOW = Date.parse("2026-11-09T18:00:00");

  it("held countdown: error first, then time left, due, manual", () => {
    expect(holdState({ fire_at: null, fire_error: "Out of stock" }, NOW)).toEqual({ kind: "error", message: "Out of stock" });
    expect(holdState({ fire_at: new Date(NOW + 90_500).toISOString(), fire_error: null }, NOW)).toEqual({ kind: "timed", secondsLeft: 91 });
    expect(holdState({ fire_at: new Date(NOW - 1000).toISOString(), fire_error: null }, NOW)).toEqual({ kind: "due" });
    expect(holdState({ fire_at: null, fire_error: null }, NOW)).toEqual({ kind: "manual" });
    expect(countdown(75)).toBe("1:15");
    expect(countdown(3725)).toBe("1:02:05");
  });

  it("hold body: manual, minutes 1..720, a clock time today or tomorrow", () => {
    expect(holdBody({ mode: "manual" }, NOW)).toEqual({});
    expect(holdBody({ mode: "minutes", minutes: 15 }, NOW)).toEqual({ minutes: 15 });
    expect(holdBody({ mode: "minutes", minutes: 0 }, NOW)).toBeNull();
    expect(holdBody({ mode: "minutes", minutes: 721 }, NOW)).toBeNull();
    expect(holdBody({ mode: "at", time: "25:00" }, NOW)).toBeNull();

    const later = holdBody({ mode: "at", time: "18:30" }, NOW) as { fire_at: string };

    expect(Date.parse(later.fire_at) - NOW).toBe(30 * 60_000);

    const tomorrow = holdBody({ mode: "at", time: "17:00" }, NOW) as { fire_at: string };

    expect(Date.parse(tomorrow.fire_at) - NOW).toBe(23 * 3_600_000);
    expect(holdFireAt({ minutes: 10 }, NOW)).toBe(new Date(NOW + 600_000).toISOString());
    expect(holdFireAt({}, NOW)).toBeNull();
  });

  it("held lines are skipped by the normal send", () => {
    const order = {
      lines: [
        { id: "a", line_no: 1, status: "active", kitchen_status: "pending", held: true, course: 2 },
        { id: "b", line_no: 2, status: "active", kitchen_status: "pending", held: false, course: 1 },
        { id: "c", line_no: 3, status: "active", kitchen_status: "sent", held: false, course: 1 },
      ],
    } as unknown as OrderDetail;

    expect(sendableLines(order).map((line) => line.id)).toEqual(["b"]);
    expect(courseSummary(order)).toEqual([
      { course: 1, pending: 1, held: 0, sent: 1 },
      { course: 2, pending: 0, held: 1, sent: 0 },
    ]);
  });

  it("changes after sending: options, swap and where the food goes", () => {
    expect(modifierEditRule({ kitchen_status: "pending" })).toBe("direct");
    expect(modifierEditRule({ kitchen_status: "sent" })).toBe("approval");
    expect(modifierEditRule({ kitchen_status: "ready" })).toBe("locked");
    expect(swapRule({ kitchen_status: "ready" })).toBe("approval");
    expect(swapRule({ kitchen_status: "served" })).toBe("locked");
    expect(allowedDispositions({ kitchen_status: "ready" })).toEqual(["waste"]);
    expect(defaultDisposition({ kitchen_status: "sent" })).toBe("returned");
    expect(defaultDisposition({ kitchen_status: "sent" }, "quality_issue")).toBe("waste");
    expect(defaultDisposition({ kitchen_status: "ready" }, "not_prepared")).toBe("waste");
  });

  it("gift lines, quick notes and a line's options", () => {
    expect(isGiftLine({ price_source: "promotion_gift" })).toBe(true);
    expect(isGiftLine({ price_source: "menu" })).toBe(false);
    expect(appendNote("", "No onion")).toBe("No onion");
    expect(appendNote("Well done", "No onion")).toBe("Well done, No onion");
    expect(appendNote("Well done, No onion", "No onion")).toBe("Well done, No onion");
    expect(selectionFromModifiers([{ group_id: "g", option_id: "1" }, { group_id: "g", option_id: "2" }, { group_id: "h", option_id: "3" }])).toEqual({ g: ["1", "2"], h: ["3"] });
  });
});
