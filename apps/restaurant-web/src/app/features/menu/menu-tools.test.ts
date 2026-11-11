import {
  describe,
  expect,
  it,
} from "vitest";

import {
  cleanBarcode,
  isBarcodeMissing,
  knownPriceSource,
  knownTaxTreatment,
  lookupParams,
  lookupPath,
  scanBranch,
  taxRateText,
} from "./barcode-lookup";

import {
  comboProblems,
  emptyCombo,
  emptySlot,
  moveCombo,
  valuesFromCombo,
  type ComboDetail,
} from "./combos/combos";

import {
  barcodesProblem,
} from "./items/items";

import {
  missingLines,
  otherCurrencies,
  pricesLink,
  type MissingPricesReply,
} from "./missing-prices/missing-prices";

function server(id: string, sort: number, name = id): ComboDetail {
  return { id, branch_id: null, category_id: null, name, base_price: "5", status: "active", sort_order: sort, is_featured: false, slots: [] };
}

describe("barcodes", () => {
  it("checks shape and repeats", () => {
    expect(barcodesProblem([])).toBeNull();
    expect(barcodesProblem([{ barcode: "6291041500213" }, { barcode: "ABC-1.2" }])).toBeNull();
    expect(barcodesProblem([{ barcode: "12" }])).toBe("items.errors.barcode");
    expect(barcodesProblem([{ barcode: "has space" }])).toBe("items.errors.barcode");
    expect(barcodesProblem([{ barcode: "abc123" }, { barcode: " ABC123 " }])).toBe("items.errors.barcodeRepeated");
  });

  it("is part of the combo's checks", () => {
    const values = { ...emptyCombo(), names: { ar: "وجبة" }, price: "5", slots: [{ ...emptySlot(), names: { ar: "مشروب" } }] };

    expect(comboProblems(values, ["ar"]).barcodes).toBeUndefined();
    expect(comboProblems({ ...values, barcodes: [{ key: "b", barcode: "x", type: "other", isPrimary: true, saved: false }] }, ["ar"]).barcodes).toBe("items.errors.barcode");
  });

  it("reads a combo's saved barcodes", () => {
    const values = valuesFromCombo({ ...server("c1", 0), barcodes: [{ id: "b1", barcode: "111222", barcode_type: "ean13", is_primary: true }] }, [], "ar", (path) => path);

    expect(values.barcodes).toEqual([{ key: "barcode-b1", barcode: "111222", type: "ean13", isPrimary: true, saved: true, id: "b1" }]);
    expect(values.removedBarcodeIds).toEqual([]);
  });
});

describe("find by barcode", () => {
  it("trims what was typed or scanned", () => {
    expect(cleanBarcode("  123456 \n")).toBe("123456");
    expect(cleanBarcode("x".repeat(80))).toHaveLength(60);
  });

  it("opens the item or the combo", () => {
    expect(lookupPath({ type: "item", item: { id: "i1" }, combo: null })).toBe("/menu/items/i1");
    expect(lookupPath({ type: "combo", item: null, combo: { id: "c1" } })).toBe("/menu/combos/c1");
    expect(lookupPath({ type: "combo", item: { id: "i1" }, combo: null })).toBeNull();
    expect(lookupPath(null)).toBeNull();
  });

  it("asks for the header's branch only when one is picked", () => {
    expect(scanBranch("b1", "__all__")).toBe("b1");
    expect(scanBranch("__all__", "__all__")).toBeUndefined();
    expect(scanBranch(null, "__all__")).toBeUndefined();
  });

  it("sends the channel only with a branch", () => {
    expect(lookupParams("123")).toEqual({ barcode: "123" });
    expect(lookupParams("123", undefined, "dine_in")).toEqual({ barcode: "123" });
    expect(lookupParams("123", "b1")).toEqual({ barcode: "123", branch_id: "b1" });
    expect(lookupParams("123", "b1", "delivery")).toEqual({ barcode: "123", branch_id: "b1", channel: "delivery" });
  });

  it("treats only an unknown barcode as not found", () => {
    expect(isBarcodeMissing({ kind: "http", status: 404, code: "BARCODE_NOT_FOUND", data: {} })).toBe(true);
    expect(isBarcodeMissing({ kind: "http", status: 404, code: null, data: {} })).toBe(true);
    expect(isBarcodeMissing({ kind: "http", status: 404, code: "BRANCH_NOT_FOUND", data: {} })).toBe(false);
    expect(isBarcodeMissing({ kind: "http", status: 400, code: "INVALID_CHANNEL", data: {} })).toBe(false);
  });

  it("words the tax rate, price source and treatment", () => {
    expect(taxRateText("16.0000")).toBe("16");
    expect(taxRateText("7.5000")).toBe("7.5");
    expect(taxRateText("0.0000")).toBe("0");
    expect(taxRateText(null)).toBeNull();
    expect(taxRateText("")).toBeNull();
    expect(knownPriceSource("channel")).toBe("channel");
    expect(knownPriceSource("mystery")).toBeNull();
    expect(knownTaxTreatment("zero_rated")).toBe("zero_rated");
    expect(knownTaxTreatment(undefined)).toBeNull();
  });
});

describe("combo order", () => {
  const rows = [server("b", 1), server("a", 0), server("c", 2)];

  it("swaps with the neighbour and numbers every combo", () => {
    expect(moveCombo(rows, "b", 1)).toEqual([
      { id: "a", sort_order: 0 },
      { id: "c", sort_order: 1 },
      { id: "b", sort_order: 2 },
    ]);
    expect(moveCombo(rows, "b", -1)).toEqual([
      { id: "b", sort_order: 0 },
      { id: "a", sort_order: 1 },
      { id: "c", sort_order: 2 },
    ]);
  });

  it("does nothing at either end or for an unknown combo", () => {
    expect(moveCombo(rows, "a", -1)).toBeNull();
    expect(moveCombo(rows, "c", 1)).toBeNull();
    expect(moveCombo(rows, "zz", 1)).toBeNull();
  });
});

describe("missing prices", () => {
  const reply: MissingPricesReply = {
    base_currency: "JOD",
    currencies: ["JOD", "SAR", "USD"],
    items: [
      { id: "i2", name: "شاورما", missing_currencies: ["USD", "SAR"] },
      { id: "i1", name: "برغر", names: { ar: "برغر", en: "Burger" }, missing_currencies: ["SAR"] },
      { id: "i3", name: "ماء", missing_currencies: [] },
    ],
    combos: [{ id: "c1", name: "وجبة", missing_currencies: ["USD"] }],
  };
  const name = (row: { name?: string; names?: Record<string, string> }) => row.names?.en ?? row.name ?? "";

  it("lists items then combos, each linking to its prices tab", () => {
    const lines = missingLines(reply, { name });

    expect(lines.map((line) => line.id)).toEqual(["i1", "i2", "c1"]);
    expect(lines[1]).toMatchObject({ kind: "item", missing: ["SAR", "USD"], link: "/menu/items/i2?tab=prices" });
    expect(lines[2]?.link).toBe("/menu/combos/c1?tab=prices");
  });

  it("filters by currency and name", () => {
    expect(missingLines(reply, { name, currency: "USD" }).map((line) => line.id)).toEqual(["i2", "c1"]);
    expect(missingLines(reply, { name, search: "burg" }).map((line) => line.id)).toEqual(["i1"]);
  });

  it("knows the currencies besides the restaurant's", () => {
    expect(otherCurrencies(reply)).toEqual(["SAR", "USD"]);
    expect(pricesLink("item", "x")).toBe("/menu/items/x?tab=prices");
  });
});
