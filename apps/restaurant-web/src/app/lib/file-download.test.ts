import { describe, expect, it } from "vitest";

import { cleanQuery, fileNameFromDisposition } from "./file-download";

describe("fileNameFromDisposition", () => {
  it("reads the plain and the UTF-8 name, else the fallback", () => {
    expect(fileNameFromDisposition('attachment; filename="role-matrix.csv"', "x.csv")).toBe("role-matrix.csv");
    expect(fileNameFromDisposition("attachment; filename*=UTF-8''%D8%AA%D9%82%D8%B1%D9%8A%D8%B1.xlsx", "x.xlsx")).toBe("تقرير.xlsx");
    expect(fileNameFromDisposition(null, "fallback.csv")).toBe("fallback.csv");
    expect(fileNameFromDisposition("attachment", "fallback.csv")).toBe("fallback.csv");
  });
});

describe("cleanQuery", () => {
  it("drops empty filters", () => {
    expect(cleanQuery({ a: "", b: undefined, c: null, d: "x", e: 0, f: false })).toEqual({ d: "x", e: 0, f: false });
  });
});
