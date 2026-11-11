import {
  describe,
  expect,
  it,
} from "vitest";

import {
  receiptLang,
  receiptPath,
  receiptQuery,
} from "./server-receipt";

describe("server receipts (X5 §1)", () => {
  it("prints Arabic for Arabic, English for every other language", () => {
    expect(receiptLang("ar")).toBe("ar");
    expect(receiptLang("ar-JO")).toBe("ar");
    expect(receiptLang("de")).toBe("en");
    expect(receiptLang(undefined)).toBe("en");
  });

  it("builds the path and the query", () => {
    expect(receiptPath("purchasing/goods-receipts", "g1")).toBe("/receipts/purchasing/goods-receipts/g1");
    expect(receiptQuery({ lang: "ar", format: "html" })).toEqual({ lang: "ar", format: "html" });
    expect(receiptQuery({ paper: "a4", lang: "en", format: "pdf" })).toEqual({ paper: "a4", lang: "en", format: "pdf", download: true });
  });
});
