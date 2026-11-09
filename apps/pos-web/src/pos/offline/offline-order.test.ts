import { describe, expect, it } from "vitest";

import { localAddLine, localPayment, localRemoveLine, localSetQuantity, newLocalOrder } from "./offline-order";

const order = () =>
  newLocalOrder({ id: "local-o", label: "3", type: "takeaway", tableId: null, tableCode: null, guests: null, terminalId: "t", branchId: "b", userId: "u", currency: "JOD", now: "2026-11-09T10:00:00Z" });

describe("offline order", () => {
  it("adds lines with an estimated total", () => {
    const next = localAddLine(order(), { lineId: "local-line-1", itemId: "i", name: "Tea", unitPrice: "1.500", modifiers: [{ group_id: "g", option_id: "o", name: "Mint", price_delta: "0.250" }], quantity: 2 });

    expect(next.totals?.grand_total).toBe("3.500");
    expect(next.provisional).toBe(true);
    expect(localSetQuantity(next, "local-line-1", 1).totals?.grand_total).toBe("1.750");
    expect(localRemoveLine(next, "local-line-1").totals).toBeNull();
  });

  it("cash: change only above what is left; settles the order", () => {
    const withLine = localAddLine(order(), { lineId: "local-line-1", itemId: "i", name: "Tea", unitPrice: "4.250", modifiers: [], quantity: 1 });
    const result = localPayment(withLine, null, { id: "local-p", method: "cash", amount: 5000n });

    expect(result.payment.amount).toBe("4.250");
    expect(result.change).toBe(750n);
    expect(result.order.status).toBe("paid");
    expect(result.payments.paid).toBe("4.250");
  });

  it("card part payment leaves the order open", () => {
    const withLine = localAddLine(order(), { lineId: "local-line-1", itemId: "i", name: "Tea", unitPrice: "10", modifiers: [], quantity: 1 });
    const result = localPayment(withLine, null, { id: "local-p", method: "card", amount: 4000n, reference: "123" });

    expect(result.order.status).toBe("draft");
    expect(result.order.payable_total).toBe("10.000");
    expect(result.change).toBe(0n);
  });
});
