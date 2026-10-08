import { describe, expect, it } from "vitest";

import { linkStatus } from "@onsetway/self-service";

import { ACCOUNT_TABS, resolveAccountTab, securityRedirect, visibleAccountTabs } from "./account-tabs";

describe("«My account» tabs", () => {
  it("an employee sees every tab, Today first", () => {
    expect(visibleAccountTabs("linked")).toEqual([...ACCOUNT_TABS]);
    expect(resolveAccountTab(null, visibleAccountTabs("linked"))).toBe("today");
  });

  it("anyone else sees Security only", () => {
    for (const link of ["not_linked", "not_active", "unavailable", "pending"] as const) {
      expect(visibleAccountTabs(link)).toEqual(["security"]);
    }
  });

  it("keeps a visible tab from the URL, falls back otherwise", () => {
    expect(resolveAccountTab("requests", visibleAccountTabs("linked"))).toBe("requests");
    expect(resolveAccountTab("today", visibleAccountTabs("not_linked"))).toBe("security");
    expect(resolveAccountTab("nope", visibleAccountTabs("linked"))).toBe("today");
  });

  it("old security links land on the Security tab with their anchor", () => {
    expect(securityRedirect("")).toBe("/account?tab=security");
    expect(securityRedirect("#change-password")).toBe("/account?tab=security#change-password");
  });
});

describe("linkStatus (is the user an employee?)", () => {
  const apiError = (status: number, code: string) => ({ isAxiosError: true, response: { status, data: { code } } });

  it("data → linked, still loading → pending", () => {
    expect(linkStatus({ isPending: false, data: { employee: {} } })).toBe("linked");
    expect(linkStatus({ isPending: true })).toBe("pending");
  });

  it("reads the Backend code", () => {
    expect(linkStatus({ isPending: false, error: apiError(403, "NOT_LINKED_TO_EMPLOYEE") })).toBe("not_linked");
    expect(linkStatus({ isPending: false, error: apiError(403, "EMPLOYEE_NOT_ACTIVE") })).toBe("not_active");
    expect(linkStatus({ isPending: false, error: apiError(403, "FORBIDDEN") })).toBe("unavailable");
    expect(linkStatus({ isPending: false, error: new Error("offline") })).toBe("unavailable");
  });
});
