import { describe, expect, it } from "vitest";

import {
  branchFormSchema,
  branchFormValues,
  buildBranchPatch,
  confirmContractTypeChange,
  contractTypeChangeOf,
  archivedFrom,
  coordinatesOf,
  filterBranchRows,
  generateBranchCode,
  isBranchNameTaken,
  newBranchValues,
  orderBranchTree,
  parseContractType,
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
  archivedAt: null,
  latitude: null,
  longitude: null,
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
    const result = branchFormSchema(true).safeParse({
      ...newBranchValues({ countryCode: "JO", currencyCode: "JOD", timezone: "Asia/Amman" }),
      name: "HQ",
      isHeadOffice: true,
      parentBranchId: "abdoun",
      taxRegistrationNumber: "123",
      commercialRegistrationNumber: "CR-1",
    });

    expect(result.success).toBe(false);
  });

  const issuesOf = (isNew: boolean, values: Partial<ReturnType<typeof newBranchValues>>) => {
    const result = branchFormSchema(isNew).safeParse({
      ...newBranchValues({ countryCode: "JO", currencyCode: "JOD", timezone: "Asia/Amman" }),
      name: "Khalda",
      ...values,
    });

    return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join(".")}:${issue.message}`);
  };

  it("a new branch needs its tax number and commercial registration (weekly edits v2 §5)", () => {
    expect(issuesOf(true, {})).toEqual([
      "taxRegistrationNumber:form.errors.taxNumberRequired",
      "commercialRegistrationNumber:form.errors.commercialNumberRequired",
    ]);
    expect(issuesOf(true, { taxRegistrationNumber: " 123456789 ", commercialRegistrationNumber: "CR-1" })).toEqual([]);
    // editing doesn't ask for them (they live in the tax settings)
    expect(issuesOf(false, {})).toEqual([]);
  });

  it("the position is a pair, in range, up to 6 decimals (DLV §1)", () => {
    const ok = { taxRegistrationNumber: "1", commercialRegistrationNumber: "2" };

    expect(issuesOf(true, { ...ok, latitude: "31.9539" })).toEqual(["longitude:form.errors.coordinatesPair"]);
    expect(issuesOf(true, { ...ok, latitude: "91", longitude: "35" })).toEqual(["latitude:form.errors.latitudeRange"]);
    expect(issuesOf(true, { ...ok, latitude: "31.1234567", longitude: "35" })).toEqual(["latitude:form.errors.coordinateFormat"]);
    expect(issuesOf(true, { ...ok, latitude: "31.953900", longitude: "-35.910600" })).toEqual([]);
    expect(coordinatesOf({ latitude: "31.9539", longitude: "35.9106" })).toEqual({ latitude: 31.9539, longitude: 35.9106 });
    expect(coordinatesOf({ latitude: "", longitude: "" })).toBeNull();
  });

  it("the position is patched as a pair, and cleared as null + null", () => {
    const placed = branch("khalda", "Khalda", { latitude: 31.95, longitude: 35.91 });

    expect(buildBranchPatch(placed, { ...branchFormValues(placed), longitude: "35.92" })).toEqual({ latitude: 31.95, longitude: 35.92 });
    expect(buildBranchPatch(placed, { ...branchFormValues(placed), latitude: "", longitude: "" })).toEqual({ latitude: null, longitude: null });
    expect(buildBranchPatch(placed, branchFormValues(placed))).toEqual({});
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

describe("contract type (O1)", () => {
  it("filters rows by contract type", () => {
    const rows = orderBranchTree([
      branch("a", "Abdoun"),
      branch("b", "Sweifieh", { contractType: "franchise" }),
    ]);

    expect(filterBranchRows(rows, { search: "", contractType: "franchise" }).map((row) => row.branch.id)).toEqual(["b"]);
  });

  it("only accepts known types from the URL", () => {
    expect(parseContractType("franchise")).toBe("franchise");
    expect(parseContractType("FRANCHISE")).toBeUndefined();
    expect(parseContractType(undefined)).toBeUndefined();
  });

  it("reads from / to of the confirmation error", () => {
    expect(contractTypeChangeOf({ code: "CONTRACT_TYPE_CHANGE_NEEDS_CONFIRMATION", data: { from: "company_owned", to: "franchise" } }))
      .toEqual({ from: "company_owned", to: "franchise" });
    expect(contractTypeChangeOf({ code: "CONTRACT_TYPE_CHANGE_NEEDS_CONFIRMATION", data: { details: { from: "franchise", to: "x" } } }))
      .toEqual({ from: "franchise", to: null });
    expect(contractTypeChangeOf({ code: "CONTRACT_LINKING_RULE_VIOLATED", data: {} })).toBeNull();
  });

  it("resends the patch with the confirmation and a trimmed reason", () => {
    expect(confirmContractTypeChange({ contract_type: "franchise" }, "  signed  ")).toEqual({
      contract_type: "franchise",
      confirm_contract_type_change: true,
      contract_type_change_reason: "signed",
    });
  });
});

describe("archived answer check", () => {
  const live = [branch("a", "Main", { isHeadOffice: true }), branch("b", "Airport")];

  it("a server that ignores ?status=archived sends the live list → nothing shown, flagged", () => {
    expect(archivedFrom(live, live)).toEqual({ branches: [], ignored: true });
  });

  it("keeps only really archived branches", () => {
    const result = archivedFrom([...live, branch("c", "Old", { status: "inactive", archivedAt: "2026-11-01T00:00:00Z" })], live);

    expect(result.ignored).toBe(false);
    expect(result.branches.map((item) => item.id)).toEqual(["c"]);
  });

  it("no answer / empty → nothing, not flagged", () => {
    expect(archivedFrom(undefined, live)).toEqual({ branches: [], ignored: false });
    expect(archivedFrom([], live)).toEqual({ branches: [], ignored: false });
  });
});
