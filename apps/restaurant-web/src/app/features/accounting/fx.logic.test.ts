import { describe, expect, it } from "vitest";

import { mapEntry, mapLineFx } from "./accounting-logic";

import {
  currencyTone,
  formatFxRate,
  fxLineAmount,
  fxSettingsSchema,
  inverseRate,
  manualRateSchema,
  mapFxStatus,
  toManualRate,
} from "./fx/fx-logic";

const TODAY = "2026-10-29";

describe("exchange rates (ACC-FX §2)", () => {
  it("every foreign currency shows — one with no rate yet is red", () => {
    const status = mapFxStatus({
      base_currency: "JOD",
      foreign_currencies: ["SAR", "USD"],
      today: TODAY,
      auto_fetch: true,
      fetch_interval_hours: 6,
      max_stale_days: 3,
      last_fetch_at: null,
      last_fetch_status: null,
      last_fetch_error: null,
      provider: "open.er-api.com",
      currencies: [{ currency_code: "SAR", latest: { rate_to_base: "0.18906665", rate_date: "2026-10-27", source: "api" }, stale_today: true, blocked: false }],
      stale_entries: 2,
    });

    expect(status.currencies.map((currency) => [currency.code, currency.rateToBase, currencyTone(currency)])).toEqual([
      ["SAR", "0.18906665", "warning"],
      ["USD", null, "danger"],
    ]);
    expect(status.staleEntries).toBe(2);
  });

  it("a manual rate is typed the way it's quoted and sent as from / to", () => {
    const schema = manualRateSchema(TODAY);
    const values = { currency: "SAR", direction: "base_to_foreign" as const, rate: "5,29", date: TODAY };

    expect(schema.safeParse(values).success).toBe(true);
    expect(schema.safeParse({ ...values, rate: "0" }).success).toBe(false);
    expect(schema.safeParse({ ...values, date: "2026-10-30" }).success).toBe(false);
    expect(toManualRate("JOD", values, TODAY)).toEqual({ from_currency_code: "JOD", to_currency_code: "SAR", rate: 5.29 });
    expect(toManualRate("JOD", { ...values, direction: "foreign_to_base", currency: "USD", rate: "0.709", date: "2026-10-28" }, TODAY)).toEqual({
      from_currency_code: "USD",
      to_currency_code: "JOD",
      rate: 0.709,
      rate_date: "2026-10-28",
    });
  });

  it("rates read both ways", () => {
    expect(inverseRate("0.18906665")).toBeCloseTo(5.2891, 4);
    expect(inverseRate(null)).toBeNull();
    expect(formatFxRate("0.18906665")).toBe("0.18906665");
    expect(formatFxRate("5.28914000")).toBe("5.2891");
  });

  it("settings: every 1–24 hours", () => {
    expect(fxSettingsSchema.safeParse({ autoFetch: true, intervalHours: "6", maxStaleDays: "3" }).success).toBe(true);
    expect(fxSettingsSchema.safeParse({ autoFetch: true, intervalHours: "25", maxStaleDays: "3" }).success).toBe(false);
    expect(fxSettingsSchema.safeParse({ autoFetch: true, intervalHours: "6", maxStaleDays: "-1" }).success).toBe(false);
  });
});

describe("converted entries (ACC-FX §3)", () => {
  it("a line in another currency keeps what it was and the rate", () => {
    expect(mapLineFx({ currency_code: null, fx_rate: null }, false)).toBeNull();
    expect(mapLineFx({ currency_code: "SAR", original_debit: "53.7000", original_credit: "0.0000", fx_rate: "0.18906665" }, true)).toEqual({
      currency: "SAR",
      originalDebit: "53.7000",
      originalCredit: "0.0000",
      rate: "0.18906665",
      isStale: true,
    });
    expect(fxLineAmount("53.7000", "SAR", "0.18906665")).toBe("53.70 SAR × 0.18906665");
  });

  it("an entry says whether it has foreign lines and an older rate", () => {
    const entry = mapEntry({
      id: "e",
      entry_number: "JE-1",
      entry_date: TODAY,
      period_id: null,
      entry_type: "inventory",
      status: "posted",
      description: null,
      source_module: "INV",
      total_debit: "10.1529",
      total_credit: "10.1529",
      reverses_entry_id: null,
      reversed_by_entry_id: null,
      created_at: TODAY,
      created_by: null,
      updated_at: null,
      submitted_at: null,
      approved_at: null,
      rejected_at: null,
      rejection_reason: null,
      posted_at: TODAY,
      reversed_at: null,
      reversal_reason: null,
      has_fx: true,
      fx_is_stale: true,
    });

    expect([entry.hasFx, entry.fxIsStale]).toEqual([true, true]);
  });
});
