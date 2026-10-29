import { describe, expect, it } from "vitest";

import {
  mapMapping,
  parseCatalogCsv,
  priceDifference,
  priceListActions,
  priceListFormSchema,
  priceListFormValues,
  problemRows,
  scorePercent,
  toPriceListBody,
} from "./catalog/catalog-logic";

import type { MappingDto } from "./catalog/catalog.types";

const httpError = (code: string, data: Record<string, unknown>) => ({
  kind: "http",
  status: 409,
  code,
  message: code,
  data,
});

describe("priceDifference", () => {
  it("is the percentage over the restaurant price", () => {
    expect(priceDifference({ basePrice: 4, price: 4.8 })).toBeCloseTo(20);
    expect(priceDifference({ basePrice: 5, price: 4.5 })).toBeCloseTo(-10);
  });

  it("compares a negative add-on by size", () => {
    expect(priceDifference({ basePrice: -0.25, price: -0.3 })).toBeCloseTo(-20);
  });

  it("has no difference without a base price", () => {
    expect(priceDifference({ basePrice: null as unknown as number, price: 3 })).toBeNull();
    expect(priceDifference({ basePrice: 0, price: 3 })).toBeNull();
  });
});

describe("price list form", () => {
  const values = priceListFormValues(null, "JOD");

  it("starts as a general list, +15%, rounded to 0.05", () => {
    expect(values).toMatchObject({ branchId: "", markupMode: "percent", markupPercent: "15", roundingStep: "0.05", currency: "JOD" });
  });

  it("needs a name and a valid markup for its mode", () => {
    const empty = priceListFormSchema.safeParse({ ...values, name: " ", markupPercent: "abc" });
    const messages = empty.success ? [] : empty.error.issues.map((issue) => issue.message);

    expect(messages).toContain("priceLists.errors.nameRequired");
    expect(messages).toContain("priceLists.errors.percent");
    expect(priceListFormSchema.safeParse({ ...values, name: "Talabat", markupPercent: "600" }).success).toBe(false);
    expect(priceListFormSchema.safeParse({ ...values, name: "Talabat", markupMode: "amount", markupAmount: "" }).success).toBe(false);
    expect(priceListFormSchema.safeParse({ ...values, name: "Talabat", markupMode: "none", markupPercent: "" }).success).toBe(true);
    expect(priceListFormSchema.safeParse({ ...values, name: "Talabat", roundingStep: "0" }).success).toBe(false);
    expect(priceListFormSchema.safeParse({ ...values, name: "Talabat", roundingStep: "" }).success).toBe(true);
  });

  it("sends only the markup of its mode, and the currency only for a new general list", () => {
    const general = toPriceListBody({ ...values, name: " Talabat ", markupPercent: "12,5" }, false);

    expect(general).toEqual({
      branch_id: null,
      name: "Talabat",
      markup_mode: "percent",
      markup_percent: 12.5,
      markup_amount: null,
      rounding_step: 0.05,
      currency_code: "JOD",
      effective_from: null,
    });

    const branch = toPriceListBody({ ...values, name: "Abdoun", branchId: "b-1", markupMode: "amount", markupAmount: "0.5", roundingStep: "" }, false);

    expect(branch).toMatchObject({ branch_id: "b-1", markup_percent: null, markup_amount: 0.5, rounding_step: null });
    expect(branch).not.toHaveProperty("currency_code");

    const editing = toPriceListBody({ ...values, name: "Talabat" }, true);

    expect(editing).not.toHaveProperty("branch_id");
    expect(editing).not.toHaveProperty("currency_code");
  });
});

describe("priceListActions", () => {
  const all = { manage: true, publish: true };

  it("lets a generated draft be edited and published", () => {
    expect(priceListActions({ status: "draft", generatedAt: "2026-10-29T08:00:00Z" }, all)).toEqual({
      edit: true,
      remove: true,
      generate: true,
      editRows: true,
      publish: true,
      newVersion: false,
    });
  });

  it("can't publish before generating, or without the publish permission", () => {
    expect(priceListActions({ status: "draft", generatedAt: null }, all).publish).toBe(false);
    expect(priceListActions({ status: "draft", generatedAt: "2026-10-29T08:00:00Z" }, { manage: true, publish: false }).publish).toBe(false);
  });

  it("only makes a new version from a published list", () => {
    expect(priceListActions({ status: "published", generatedAt: "x" }, all)).toMatchObject({ edit: false, editRows: false, publish: false, newVersion: true });
    expect(priceListActions({ status: "archived", generatedAt: "x" }, all).newVersion).toBe(false);
    expect(priceListActions({ status: "published", generatedAt: "x" }, { manage: false, publish: true }).newVersion).toBe(false);
  });
});

describe("problemRows", () => {
  it("reads the rows from a publish error", () => {
    const rows = problemRows(httpError("DLV_PRICE_BELOW_BASE", { items: [{ id: "r1", kind: "combo", name: "Family meal", base_price: "12.000", price: "11.500" }] }));

    expect(rows).toEqual([{ id: "r1", kind: "combo", name: "Family meal", basePrice: 12, price: 11.5 }]);
  });

  it("is empty when the error has no rows", () => {
    expect(problemRows(httpError("DLV_PRICE_LIST_EMPTY", {}))).toEqual([]);
    expect(problemRows(new Error("boom"))).toEqual([]);
  });
});

describe("parseCatalogCsv", () => {
  it("reads a header in any order, with a BOM and quotes", () => {
    const result = parseCatalogCsv('﻿name,code,price\r\n"Burger, classic",T-100,4.250\r\nCola,T-200,\r\n');

    expect(result.errors).toEqual([]);
    expect(result.entries).toEqual([
      { code: "T-100", name: "Burger, classic", price: 4.25 },
      { code: "T-200", name: "Cola" },
    ]);
  });

  it("reads an Arabic header and semicolons", () => {
    const result = parseCatalogCsv("الرمز;الاسم;السعر\nT-1;برجر;3,5");

    expect(result.entries).toEqual([{ code: "T-1", name: "برجر", price: 3.5 }]);
  });

  it("takes code, name, price columns when there's no header", () => {
    expect(parseCatalogCsv("T-1,Burger,3\nT-2,Fries,1.5").entries).toHaveLength(2);
  });

  it("reports bad lines by their line number and keeps the rest", () => {
    const result = parseCatalogCsv("code,name,price\n,No code,1\nT-1,,1\nT-2,Fries,abc\nT-3,Cola,1\nt-3,Cola again,1");

    expect(result.entries).toEqual([{ code: "T-3", name: "Cola", price: 1 }]);
    expect(result.errors).toEqual([
      { line: 2, reason: "code" },
      { line: 3, reason: "name" },
      { line: 4, reason: "price" },
      { line: 6, reason: "duplicate" },
    ]);
  });

  it("is empty for an empty file", () => {
    expect(parseCatalogCsv("\n\n")).toEqual({ entries: [], errors: [] });
  });
});

describe("matching", () => {
  it("marks a mapping broken when a component went off", () => {
    const mapping = mapMapping({
      id: "m1",
      kind: "menu_item",
      provider_code: "T-300",
      provider_name: "Family meal",
      mapping_type: "composite",
      match_source: "manual",
      similarity_score: null,
      status: "active",
      components: [
        { name: "Burger", quantity: "4", status: "active" },
        { name: "Cola", quantity: "2", status: "inactive" },
      ],
      modifier_option: null,
      broken: true,
    } as unknown as MappingDto);

    expect(mapping.isActive).toBe(true);
    expect(mapping.broken).toBe(true);
    expect(mapping.components).toEqual([
      { name: "Burger", quantity: 4, broken: false },
      { name: "Cola", quantity: 2, broken: true },
    ]);
  });

  it("shows the similarity as a percentage", () => {
    expect(scorePercent(0.916)).toBe(92);
    expect(scorePercent(null)).toBeNull();
  });
});
