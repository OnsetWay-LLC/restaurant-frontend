import {
  describe,
  expect,
  it,
} from "vitest";

import {
  callStatusTone,
  callSummary,
  historyOf,
  historyRangeProblem,
} from "./service-common";

describe("service calls history (C1 §8)", () => {
  it("reads a page or a list", () => {
    const page = historyOf({ items: [{ id: "c1", table_code: "12", status: "resolved", response_seconds: "42", lines: [{ code: "water", names: { en: "Water" }, quantity: "2" }] }], total: 30 });

    expect(page.total).toBe(30);
    expect(page.items[0]).toMatchObject({ id: "c1", table_code: "12", status: "resolved", response_seconds: 42, is_red: false });
    expect(page.items[0]?.lines[0]?.quantity).toBe(2);
    expect(historyOf([{ id: "c2", escalated_at: "2026-11-10T10:00:00Z" }])).toMatchObject({ total: 1, items: [{ status: "pending", is_red: true, response_seconds: null }] });
    expect(historyOf(null)).toEqual({ items: [], total: 0 });
  });

  it("summarises lines and statuses", () => {
    expect(callSummary([{ code: "w", names: { ar: "ماء", en: "Water" }, quantity: 2 }, { code: "n", names: { en: "Napkins" }, quantity: 1 }], "ar")).toBe("ماء ×2، Napkins");
    expect(callStatusTone("pending")).toBe("warning");
    expect(callStatusTone("weird")).toBe("neutral");
  });

  it("checks the period", () => {
    expect(historyRangeProblem("2026-11-01", "2026-11-10")).toBeNull();
    expect(historyRangeProblem("2026-11-10", "2026-11-01")).toBe("order");
    expect(historyRangeProblem("", "2026-11-01")).toBe("required");
  });
});
