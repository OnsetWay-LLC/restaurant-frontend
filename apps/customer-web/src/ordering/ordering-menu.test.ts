import {
  describe,
  expect,
  it,
} from "vitest";

import type {
  BranchMenuDto,
} from "@onsetway/menu-renderer";

import {
  menuForMode,
} from "./ordering-menu";

const MENU = { categories: [], combos: [{ id: "c1" }], menu_languages: ["ar"] } as unknown as BranchMenuDto;

describe("combos per ordering mode", () => {
  it("shows combos on the read-only menu", () => {
    expect(menuForMode(MENU, "browse")).toBe(MENU);
  });

  it("hides them where guests order (table, kiosk, online)", () => {
    for (const mode of ["table", "kiosk", "online"] as const) {
      expect(menuForMode(MENU, mode).combos).toEqual([]);
    }
  });

  it("keeps the same menu when there are no combos", () => {
    const empty = { ...MENU, combos: [] };

    expect(menuForMode(empty, "table")).toBe(empty);
  });
});
