import { describe, expect, it } from "vitest";

import {
  branchFormSchema,
  branchFormValues,
  buildBranchPatch,
  filterBranchRows,
  generateBranchCode,
  isBranchNameTaken,
  newBranchValues,
  orderBranchTree,
  suggestBranchCode,
} from "./branch-logic";

import type { Branch } from "./branches.types";

const branch = (
  id: string,
  name: string,
  extra: Partial<Branch> = {},
): Branch => ({
  id,
  parentBranchId: null,
  levelNo: 0,
  code: id.toUpperCase(),
  name,
  contractType: "company_owned",
  isHeadOffice: false,
  currencyCode: "JOD",
  timezoneCode: "Asia/Amman",
  countryCode: "JO",
  status: "active",
  createdAt: null,
  updatedAt: null,
  ...extra,
});

describe("hidden branch code", () => {
  it("English name → UPPER_SNAKE", () => {
    expect(suggestBranchCode("Amman  Branch 2")).toBe("AMMAN_BRANCH_2");
    expect(generateBranchCode("Café Abdoun")).toBe("CAFE_ABDOUN");
  });

  it("Arabic name → BR_ + random", () => {
    expect(generateBranchCode("فرع عبدون")).toMatch(/^BR_[A-Z2-9]{6}$/);
  });

  it("never longer than 30, even with the retry tail", () => {
    const long = "Very Long Branch Name For The Airport Terminal";

    expect(generateBranchCode(long).length).toBeLessThanOrEqual(30);
    expect(generateBranchCode(long, 1)).toMatch(/^[A-Z0-9_]{2,30}$/);
    expect(generateBranchCode(long, 1).length).toBeLessThanOrEqual(30);
  });

  it("retry adds a random tail", () => {
    expect(generateBranchCode("Abdoun", 1)).toMatch(/^ABDOUN_[A-Z2-9]{4}$/);
  });
});

describe("orderBranchTree", () => {
  const hq = branch("hq", "Head Office", { isHeadOffice: true });
  const abdoun = branch("abdoun", "Abdoun", { parentBranchId: "hq" });
  const kiosk = branch("kiosk", "Abdoun Kiosk", { parentBranchId: "abdoun" });
  const aqaba = branch("aqaba", "Aqaba");
  const orphan = branch("orphan", "Orphan", { parentBranchId: "gone" });

  it("children right under their parent, head office first", () => {
    const rows = orderBranchTree([aqaba, kiosk, orphan, abdoun, hq]);

    expect(rows.map((row) => [row.branch.id, row.depth])).toEqual([
      ["hq", 0],
      ["abdoun", 1],
      ["kiosk", 2],
      ["aqaba", 0],
      ["orphan", 0],
    ]);
    expect(rows[1].parentName).toBe("Head Office");
    expect(rows[0].childCount).toBe(1);
  });

  it("a parent loop never hides branches", () => {
    const a = branch("a", "A", { parentBranchId: "b" });
    const b = branch("b", "B", { parentBranchId: "a" });

    expect(orderBranchTree([a, b])).toHaveLength(2);
  });

  it("filtered list is flat", () => {
    const rows = orderBranchTree([hq, abdoun, kiosk, aqaba]);

    expect(
      filterBranchRows(rows, { search: "abd" }).map((row) => [row.branch.id, row.depth]),
    ).toEqual([
      ["abdoun", 0],
      ["kiosk", 0],
    ]);
    expect(filterBranchRows(rows, { search: "", status: "inactive" })).toEqual([]);
  });
});

describe("branch form", () => {
  it("head office can't have a parent", () => {
    const result = branchFormSchema.safeParse({
      ...newBranchValues({ countryCode: "JO", currencyCode: "JOD", timezone: "Asia/Amman" }),
      name: "HQ",
      isHeadOffice: true,
      parentBranchId: "abdoun",
    });

    expect(result.success).toBe(false);
  });

  it("new branch takes the restaurant's country / currency / zone", () => {
    expect(
      newBranchValues({ countryCode: "JO", currencyCode: "JOD", timezone: "Asia/Amman" }),
    ).toMatchObject({ countryCode: "JO", currencyCode: "JOD", timezoneCode: "Asia/Amman" });
  });

  it("patch has only what changed, never code / parent", () => {
    const current = branch("abdoun", "Abdoun", { parentBranchId: "hq" });
    const values = { ...branchFormValues(current), name: " Abdoun Mall ", currencyCode: "USD" };

    expect(buildBranchPatch(current, values)).toEqual({
      name: "Abdoun Mall",
      currency_code: "USD",
    });
    expect(buildBranchPatch(current, branchFormValues(current))).toEqual({});
  });

  it("names are unique, ignoring case and spaces", () => {
    const list = [branch("abdoun", "Abdoun")];

    expect(isBranchNameTaken(list, " abdoun ")).toBe(true);
    expect(isBranchNameTaken(list, "Abdoun", "abdoun")).toBe(false);
  });
});
