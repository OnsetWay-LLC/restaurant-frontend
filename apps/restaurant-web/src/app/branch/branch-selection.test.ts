import { describe, expect, it } from "vitest";

import type { ApplicationAccess } from "@onsetway/access-control";

import {
  getAppBranches,
  resolveSelectedBranch,
  scopeForSelection,
} from "./branch-selection";

import { ALL_BRANCHES, type AccessibleBranch } from "./branch.types";

const branch = (
  id: string,
  name: string,
  isHeadOffice = false,
): AccessibleBranch => ({
  id,
  code: id.toUpperCase(),
  name,
  isHeadOffice,
  currencyCode: "JOD",
  timezoneCode: "Asia/Amman",
  countryCode: "JO",
});

const ACCESSIBLE = [
  branch("sweifieh", "Sweifieh"),
  branch("abdoun", "Abdoun"),
  branch("hq", "Head Office", true),
];

const tenant: ApplicationAccess = {
  code: "restaurant",
  tenantAccess: true,
  branchIds: [],
};

const abdounOnly: ApplicationAccess = {
  code: "restaurant",
  tenantAccess: false,
  branchIds: ["abdoun"],
};

describe("getAppBranches", () => {
  it("tenant access: every accessible branch, head office first", () => {
    expect(getAppBranches(ACCESSIBLE, tenant).map((b) => b.id)).toEqual([
      "hq",
      "abdoun",
      "sweifieh",
    ]);
  });

  it("branch access: intersection with the app's branch IDs", () => {
    expect(getAppBranches(ACCESSIBLE, abdounOnly).map((b) => b.id)).toEqual([
      "abdoun",
    ]);
  });

  it("no app access: nothing", () => {
    expect(getAppBranches(ACCESSIBLE, null)).toEqual([]);
  });
});

describe("resolveSelectedBranch", () => {
  it("keeps a stored branch that is still allowed", () => {
    expect(
      resolveSelectedBranch({
        stored: "abdoun",
        candidates: ["hq", "abdoun"],
        canSelectAll: true,
      }),
    ).toBe("abdoun");
  });

  it("drops a stored branch that is no longer allowed", () => {
    expect(
      resolveSelectedBranch({
        stored: "closed-branch",
        candidates: ["abdoun"],
        canSelectAll: false,
      }),
    ).toBe("abdoun");
  });

  it("tenant access defaults to All branches", () => {
    expect(
      resolveSelectedBranch({
        stored: null,
        candidates: ["hq"],
        canSelectAll: true,
      }),
    ).toBe(ALL_BRANCHES);
  });

  it("All branches is not allowed without tenant access", () => {
    expect(
      resolveSelectedBranch({
        stored: ALL_BRANCHES,
        candidates: ["abdoun"],
        canSelectAll: false,
      }),
    ).toBe("abdoun");
  });

  it("no branches at all → null", () => {
    expect(
      resolveSelectedBranch({ stored: null, candidates: [], canSelectAll: false }),
    ).toBeNull();
  });
});

describe("scopeForSelection", () => {
  it("tenant access keeps the tenant scope even on a branch", () => {
    expect(scopeForSelection("abdoun", tenant)).toEqual({ type: "tenant" });
  });

  it("branch-only user acts in that branch's scope", () => {
    expect(scopeForSelection("abdoun", abdounOnly)).toEqual({
      type: "branch",
      branchId: "abdoun",
    });
  });
});
