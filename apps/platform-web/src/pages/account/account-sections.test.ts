import { describe, expect, it } from "vitest";

import { linkStatus } from "@onsetway/self-service";

import {
  ACCOUNT_SECTIONS,
  legacyTabTarget,
  sectionFromPath,
  sectionHref,
  visibleSections,
} from "./account-sections";

describe("«My account» sections", () => {
  it("an employee sees every section, Home first", () => {
    expect(visibleSections("linked")).toEqual(ACCOUNT_SECTIONS.map((section) => section.key));
    expect(visibleSections("linked")[0]).toBe("home");
  });

  it("a linked employee needs no role permission (HR Self-Service)", () => {
    expect(visibleSections("linked")).toEqual(["home", "schedule", "attendance", "requests", "advances", "payslips", "statement", "security"]);
    expect(sectionFromPath("/account/advances")).toBe("advances");
    expect(sectionFromPath("/account/payslips")).toBe("payslips");
    expect(sectionFromPath("/account/statement")).toBe("statement");
  });

  it("anyone else sees Home and Security only", () => {
    for (const link of ["not_linked", "not_active", "unavailable", "pending"] as const) {
      expect(visibleSections(link)).toEqual(["home", "security"]);
    }
  });

  it("builds and reads the section paths", () => {
    expect(sectionHref("home")).toBe("/account");
    expect(sectionHref("attendance")).toBe("/account/attendance");
    expect(sectionFromPath("/account")).toBe("home");
    expect(sectionFromPath("/account/")).toBe("home");
    expect(sectionFromPath("/account/schedule")).toBe("schedule");
    expect(sectionFromPath("/account/security")).toBe("security");
    expect(sectionFromPath("/account/nope")).toBe("home");
  });

  it("old ?tab= links land on the matching section, filters and anchor kept", () => {
    expect(legacyTabTarget("", "")).toBeNull();
    expect(legacyTabTarget("?tab=today", "")).toBe("/account");
    expect(legacyTabTarget("?tab=attendance&view=corrections", "")).toBe("/account/attendance?view=corrections");
    expect(legacyTabTarget("?tab=security", "#change-password")).toBe("/account/security#change-password");
    expect(legacyTabTarget("?tab=unknown", "")).toBe("/account");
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
    expect(linkStatus({ isPending: false, error: apiError(403, "EMPLOYEE_NOT_LINKED") })).toBe("not_linked");
    expect(linkStatus({ isPending: false, error: apiError(403, "EMPLOYEE_INACTIVE") })).toBe("not_active");
    expect(linkStatus({ isPending: false, error: apiError(403, "FORBIDDEN") })).toBe("unavailable");
    expect(linkStatus({ isPending: false, error: new Error("offline") })).toBe("unavailable");
  });
});
