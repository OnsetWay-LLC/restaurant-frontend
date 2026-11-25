import {
  Box,
  Clock,
} from "lucide-react";

import {
  describe,
  expect,
  it,
} from "vitest";

import {
  normalizeForSearch,
  searchNavigation,
} from "./search-navigation";

import type {
  NavigationItem,
} from "./navigation.types";

const labels: Record<string, string> = {
  items: "الأصناف",
  shifts: "الورديات",
  stock: "أرصدة المخزون",
  inv: "المخزون",
  hr: "الموظفون",
};

const items: NavigationItem[] = [
  { key: "items", labelKey: "items", icon: Box, path: "/inventory/items", sectionKey: "inv" },
  { key: "stock", labelKey: "stock", icon: Box, path: "/inventory/balances", sectionKey: "inv" },
  { key: "hr", labelKey: "hr", icon: Clock, sectionKey: "hr", children: [{ key: "shifts", labelKey: "shifts", path: "/attendance/shifts" }] },
];

const find = (query: string) => searchNavigation(items, query, (key) => labels[key] ?? key, (key) => labels[key] ?? key);

describe("sidebar search", () => {
  it("ignores hamza, taa marbuta and diacritics", () => {
    expect(normalizeForSearch("الأَصنافُ")).toBe(normalizeForSearch("الاصناف"));
    expect(normalizeForSearch("وردية")).toBe("ورديه");
  });

  it("finds pages by name, children included", () => {
    expect(find("الاصناف").map((match) => match.path)).toEqual(["/inventory/items"]);
    expect(find("ورديات").map((match) => match.path)).toEqual(["/attendance/shifts"]);
  });

  it("matches the section too, names first", () => {
    expect(find("مخزون").map((match) => match.key)).toEqual(["stock", "items"]);
  });

  it("returns nothing for an empty query", () => {
    expect(find("  ")).toEqual([]);
  });
});

describe("sidebar search in every language", () => {
  const english: Record<string, string> = { items: "Items", shifts: "Shifts", stock: "Stock balances" };

  it("finds the page by its name in another language, shown in the reader's", () => {
    const found = searchNavigation(items, "items", (key) => labels[key] ?? key, (key) => labels[key] ?? key, (key) => (english[key] ? [english[key]] : []));

    expect(found.map((match) => match.label)).toEqual(["الأصناف"]);
  });
});
