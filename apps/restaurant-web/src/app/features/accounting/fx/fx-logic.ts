import {
  z,
} from "zod";

import type {
  FxRate,
  FxRateDto,
  FxStatus,
  FxStatusDto,
} from "./fx.types";

export function mapFxRate(dto: FxRateDto): FxRate {
  return {
    id: dto.id,
    from: dto.from_currency_code,
    to: dto.to_currency_code,
    rate: dto.rate,
    date: dto.rate_date,
    source: dto.source,
    createdByName: dto.created_by_name ?? null,
    createdAt: dto.created_at,
  };
}

export function mapFxStatus(dto: FxStatusDto): FxStatus {
  return {
    base: dto.base_currency,
    today: dto.today,
    autoFetch: Boolean(dto.auto_fetch),
    intervalHours: dto.fetch_interval_hours,
    maxStaleDays: dto.max_stale_days,
    lastFetchAt: dto.last_fetch_at ?? null,
    lastFetchStatus: dto.last_fetch_status ?? null,
    lastFetchError: dto.last_fetch_error ?? null,
    provider: dto.provider ?? null,
    staleEntries: dto.stale_entries ?? 0,
    // every foreign currency shows, even one with no rate yet
    currencies: [...new Set([...(dto.foreign_currencies ?? []), ...dto.currencies.map((entry) => entry.currency_code)])].map((code) => {
      const entry = dto.currencies.find((row) => row.currency_code === code);

      return {
        code,
        rateToBase: entry?.latest?.rate_to_base ?? null,
        date: entry?.latest?.rate_date ?? null,
        source: entry?.latest?.source ?? null,
        staleToday: entry ? Boolean(entry.stale_today) : true,
        blocked: entry ? Boolean(entry.blocked) : true,
      };
    }),
  };
}

/*
 * 1 / rate, readable: 0.18906665 → 5.2891.
 */
export function inverseRate(rate: string | number | null): number | null {
  const value = Number(rate);

  return rate === null || !Number.isFinite(value) || value <= 0 ? null : 1 / value;
}

export function formatFxRate(value: string | number | null | undefined, locale = "en"): string {
  const number = Number(value);

  if (value === null || value === undefined || value === "" || !Number.isFinite(number)) {
    return "—";
  }

  return new Intl.NumberFormat(locale, { maximumFractionDigits: number < 1 ? 8 : 4 }).format(number);
}

/*
 * The rate in a line of an entry:
 * "53.70 SAR × 0.18906665".
 */
export function fxLineAmount(original: string, currency: string, rate: string, locale = "en"): string {
  const amount = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(Number(original));

  return `${amount} ${currency} × ${formatFxRate(rate, locale)}`;
}

/*
 * A manual rate: typed the way people quote
 * it — "1 JOD = 5.29 SAR" or "1 USD = 0.709
 * JOD" — and sent as from / to.
 */
export type RateDirection = "base_to_foreign" | "foreign_to_base";

export function manualRateSchema(today: string) {
  return z.object({
    currency: z.string().min(1, "fx.form.errors.currencyRequired"),
    direction: z.enum(["base_to_foreign", "foreign_to_base"]),
    rate: z
      .string()
      .trim()
      .min(1, "fx.form.errors.rateRequired")
      .refine((value) => /^\d+([.,]\d{1,8})?$/.test(value) && Number(value.replace(",", ".")) > 0, "fx.form.errors.ratePositive"),
    date: z.string().min(1, "fx.form.errors.dateRequired").refine((day) => day <= today, "fx.form.errors.dateFuture"),
  });
}

export type ManualRateValues = z.infer<ReturnType<typeof manualRateSchema>>;

export function toManualRate(base: string, values: ManualRateValues, today: string) {
  const rate = Number(values.rate.trim().replace(",", "."));

  return {
    from_currency_code: values.direction === "base_to_foreign" ? base : values.currency,
    to_currency_code: values.direction === "base_to_foreign" ? values.currency : base,
    rate,
    ...(values.date !== today ? { rate_date: values.date } : {}),
  };
}

export const fxSettingsSchema = z.object({
  autoFetch: z.boolean(),
  intervalHours: z.string().trim().refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 24, "fx.settings.errors.interval"),
  maxStaleDays: z.string().trim().refine((value) => /^\d+$/.test(value) && Number(value) <= 365, "fx.settings.errors.staleDays"),
});

export type FxSettingsValues = z.infer<typeof fxSettingsSchema>;

/*
 * The red card: entries in this currency
 * stop until a rate is entered.
 */
export function currencyTone(currency: { blocked: boolean; staleToday: boolean }): "danger" | "warning" | "success" {
  if (currency.blocked) {
    return "danger";
  }

  return currency.staleToday ? "warning" : "success";
}
