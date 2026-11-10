import { describe, expect, it } from "vitest";

import {
  carryOverSchema,
  isProrated,
  mapCarryOvers,
  mapRolloverResult,
  proratedDays,
  rolloverSchema,
  toCarryOverForm,
  toCarryOverRequest,
  toRolloverRequest,
} from "./carry-over-logic";

const fieldErrors = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]));

describe("pro-rating (FR-ATT-018)", () => {
  it("hired 1 July ≈ half, to the nearest half day", () => {
    expect(proratedDays(14, "2026-07-01", 2026)).toBe(7);
    expect(proratedDays(21, "2026-07-01", 2026)).toBe(10.5);
    expect(proratedDays(14, "2026-12-31", 2026)).toBe(0);
    expect(proratedDays(14, "2026-01-01", 2026)).toBe(14);
  });

  it("hired before the year = all; after = none; no date = all", () => {
    expect(proratedDays(14, "2025-03-10", 2026)).toBe(14);
    expect(proratedDays(14, "2027-01-05", 2026)).toBe(0);
    expect(proratedDays(14, null, 2026)).toBe(14);
    expect(isProrated(14, "2026-10-01", 2026)).toBe(true);
    expect(isProrated(14, "2024-10-01", 2026)).toBe(false);
  });

  it("uses 366 days in a leap year", () => {
    expect(proratedDays(366, "2028-07-01", 2028)).toBe(184);
  });
});

describe("carry-over policy (FR-ATT-022)", () => {
  const type = { carryOver: { enabled: false, maxDays: null, expiryMonths: 3 } };

  it("form from the type, body back", () => {
    const form = toCarryOverForm(type);

    expect(form).toEqual({ enabled: false, maxDays: "", expiryMonths: "3" });
    expect(toCarryOverRequest({ ...form, enabled: true, maxDays: "5" }, type)).toEqual({ carry_over_enabled: true, carry_over_max_days: 5, carry_over_expiry_months: 3 });
    expect(toCarryOverRequest({ ...form, enabled: true }, type)).toEqual({ carry_over_enabled: true, carry_over_max_days: null, carry_over_expiry_months: 3 });
    expect(toCarryOverRequest({ enabled: false, maxDays: "x", expiryMonths: "99" }, { carryOver: { enabled: true, maxDays: 4, expiryMonths: 6 } })).toEqual({
      carry_over_enabled: false,
      carry_over_max_days: 4,
      carry_over_expiry_months: 6,
    });
  });

  it("expiry 1–24 months; cap above zero, whole or half days", () => {
    expect(fieldErrors(carryOverSchema.safeParse({ enabled: true, maxDays: "", expiryMonths: "25" })).expiryMonths).toBe("form.carryExpiryRange");
    expect(fieldErrors(carryOverSchema.safeParse({ enabled: true, maxDays: "0", expiryMonths: "3" })).maxDays).toBe("form.carryMaxRange");
    expect(carryOverSchema.safeParse({ enabled: true, maxDays: "2.5", expiryMonths: "12" }).success).toBe(true);
    expect(carryOverSchema.safeParse({ enabled: false, maxDays: "bad", expiryMonths: "" }).success).toBe(true);
  });
});

describe("rollover", () => {
  it("maps carried balances defensively", () => {
    const [row] = mapCarryOvers({ items: [{ id: "c1", employee_id: "e1", leave_type_id: "t1", leave_type_name: "Annual", from_year: 2025, carried_days: "5.00", consumed_days: "2.00", expired_days: "0", expires_at: "2026-03-31T00:00:00Z" }] });

    expect(row).toEqual({ id: "c1", employeeId: "e1", typeId: "t1", typeName: "Annual", year: 2026, carried: 5, used: 2, expired: 0, left: 3, expiresOn: "2026-03-31" });
    expect(mapCarryOvers(null)).toEqual([]);
  });

  it("run: optional year; the result in numbers", () => {
    expect(toRolloverRequest({ year: "" })).toEqual({});
    expect(toRolloverRequest({ year: "2027" })).toEqual({ year: 2027 });
    expect(fieldErrors(rolloverSchema.safeParse({ year: "27" })).year).toBe("form.yearRequired");
    expect(mapRolloverResult({ year: 2027, carried_employees: 12, carried_days: "40.50", expired_records: 1, expired_days: "2.00" })).toEqual({ year: 2027, employees: 12, carriedDays: 40.5, expiredRecords: 1, expiredDays: 2 });
  });
});
