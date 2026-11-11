import {
  describe,
  expect,
  it,
} from "vitest";

import {
  receiptHasSuggestion,
} from "./pur-gaps";

describe("receipt → return suggestion link", () => {
  it("only for posted receipts with rejected quantities", () => {
    expect(receiptHasSuggestion("posted", [{ qty_rejected: "0" }, { qty_rejected: "2.5" }])).toBe(true);
    expect(receiptHasSuggestion("reversed", [{ qty_rejected: 1 }])).toBe(true);
    expect(receiptHasSuggestion("draft", [{ qty_rejected: "3" }])).toBe(false);
    expect(receiptHasSuggestion("posted", [{ qty_rejected: "0" }, { qty_rejected: null }])).toBe(false);
  });
});
