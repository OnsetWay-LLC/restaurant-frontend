import {
  describe,
  expect,
  it,
} from "vitest";

import {
  MAX_IMPORT_LINES,
  parseCsvAmount,
  parseCsvDate,
  parseCsvKind,
  parseStatementCsv,
  splitCsv,
} from "./recon-csv";

describe("splitCsv", () => {
  it("handles quotes, escaped quotes, CRLF and a BOM", () => {
    expect(splitCsv("﻿a,b\r\n\"x, y\",\"he said \"\"hi\"\"\"\r\n")).toEqual([["a", "b"], ["x, y", "he said \"hi\""]]);
  });

  it("detects semicolon and tab delimiters and skips blank lines", () => {
    expect(splitCsv("a;b\n1;2\n\n")).toEqual([["a", "b"], ["1", "2"]]);
    expect(splitCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("parseCsvAmount", () => {
  it("reads common number styles", () => {
    expect(parseCsvAmount("12.50")).toBe("12.50");
    expect(parseCsvAmount("1,234.50")).toBe("1234.50");
    expect(parseCsvAmount("1.234,50")).toBe("1234.50");
    expect(parseCsvAmount("12,5")).toBe("12.5");
    expect(parseCsvAmount("(3.00)")).toBe("-3.00");
    expect(parseCsvAmount("-0.40")).toBe("-0.40");
    expect(parseCsvAmount("+7")).toBe("7");
  });

  it("rejects junk and too many decimals", () => {
    expect(parseCsvAmount("abc")).toBeNull();
    expect(parseCsvAmount("")).toBeNull();
    expect(parseCsvAmount("1.23456")).toBeNull();
  });
});

describe("parseCsvKind / parseCsvDate", () => {
  it("maps provider words to kinds", () => {
    expect(parseCsvKind("Charge")).toBe("charge");
    expect(parseCsvKind("payment_refund")).toBe("refund");
    expect(parseCsvKind("Stripe Fee")).toBe("fee");
    expect(parseCsvKind("chargeback")).toBe("dispute");
    expect(parseCsvKind("whatever")).toBe("other");
  });

  it("reads dates as UTC", () => {
    expect(parseCsvDate("2026-11-01")).toBe("2026-11-01T00:00:00.000Z");
    expect(parseCsvDate("2026-11-01 10:30")).toBe("2026-11-01T10:30:00.000Z");
    expect(parseCsvDate("1762000000")).toBe(new Date(1762000000 * 1000).toISOString());
    expect(parseCsvDate("not a date")).toBeNull();
  });
});

describe("parseStatementCsv", () => {
  it("reads a Stripe-like export", () => {
    const csv = "id,Type,Source,Amount,Fee,Net,Currency,Created (UTC)\ntxn_1,charge,pi_1,12.50,0.40,12.10,jod,2026-11-01 10:00\ntxn_2,refund,pi_1,-2.00,,,-JOD-,2026-11-02";
    const result = parseStatementCsv(csv);

    expect(result.rowCount).toBe(2);
    expect(result.lines).toEqual([{ txn_id: "txn_1", ref: "pi_1", kind: "charge", gross: "12.50", fee: "0.40", net: "12.10", currency: "JOD", occurred_at: "2026-11-01T10:00:00.000Z" }]);
    expect(result.problems).toEqual([{ row: 3, key: "csv.badCurrency" }]);
  });

  it("uses the default currency when the column is missing", () => {
    const result = parseStatementCsv("txn_id;gross\nA;5,25", { defaultCurrency: "usd" });

    expect(result.problems).toEqual([]);
    expect(result.lines).toEqual([{ txn_id: "A", kind: "other", gross: "5.25", currency: "USD" }]);
  });

  it("reports missing columns", () => {
    const result = parseStatementCsv("foo,bar\n1,2");

    expect(result.lines).toEqual([]);
    expect(result.problems.map((problem) => problem.column)).toEqual(["txn_id", "gross", "currency"]);
  });

  it("flags duplicates, bad amounts and bad dates per row", () => {
    const result = parseStatementCsv("txn_id,gross,currency,date,fee\nA,1,JOD,,\nA,1,JOD,,\nB,x,JOD,,\nC,1,JOD,yesterday,\nD,1,JOD,,zz");

    expect(result.lines.map((line) => line.txn_id)).toEqual(["A"]);
    expect(result.problems).toEqual([
      { row: 3, key: "csv.duplicateTxn" },
      { row: 4, key: "csv.badAmount", column: "gross" },
      { row: 5, key: "csv.badDate" },
      { row: 6, key: "csv.badAmount", column: "fee" },
    ]);
  });

  it("refuses an empty file and more than the limit", () => {
    expect(parseStatementCsv("txn_id,gross,currency").problems).toEqual([{ row: 0, key: "csv.empty" }]);

    const rows = Array.from({ length: MAX_IMPORT_LINES + 1 }, (_, index) => `t${index},1,JOD`).join("\n");
    const result = parseStatementCsv(`txn_id,gross,currency\n${rows}`);

    expect(result.lines).toEqual([]);
    expect(result.problems).toEqual([{ row: 0, key: "csv.tooMany" }]);
  });
});
