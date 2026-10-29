/*
 * ==========================================
 * EXCHANGE RATES (contract ACC-FX v1.0)
 * ==========================================
 *
 * The books are kept in the restaurant's
 * currency. A rate means 1 from = rate to,
 * and one side is always the restaurant's
 * currency. One rate per pair per day: a
 * manual one replaces the fetched one, a
 * fetch never writes over a manual one.
 */
export type RateSource = "api" | "manual";

export interface FxRateDto {
  id: string;
  from_currency_code: string;
  to_currency_code: string;
  rate: string;
  rate_date: string;
  source: RateSource;
  fetched_at: string | null;
  created_by: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface FxRate {
  id: string;
  from: string;
  to: string;
  rate: string;
  date: string;
  source: RateSource;
  createdByName: string | null;
  createdAt: string;
}

export interface FxCurrencyDto {
  currency_code: string;
  latest: { rate_to_base: string; rate_date: string; source: RateSource } | null;
  stale_today: boolean;
  blocked: boolean;
}

export interface FxStatusDto {
  base_currency: string;
  foreign_currencies: string[];
  today: string;
  auto_fetch: boolean;
  fetch_interval_hours: number;
  max_stale_days: number;
  last_fetch_at: string | null;
  last_fetch_status: "ok" | "failed" | null;
  last_fetch_error: string | null;
  provider: string | null;
  currencies: FxCurrencyDto[];
  stale_entries: number;
}

export interface FxCurrency {
  code: string;
  /*
   * 1 code = rateToBase base.
   */
  rateToBase: string | null;
  date: string | null;
  source: RateSource | null;
  staleToday: boolean;
  blocked: boolean;
}

export interface FxStatus {
  base: string;
  today: string;
  autoFetch: boolean;
  intervalHours: number;
  maxStaleDays: number;
  lastFetchAt: string | null;
  lastFetchStatus: "ok" | "failed" | null;
  lastFetchError: string | null;
  provider: string | null;
  currencies: FxCurrency[];
  staleEntries: number;
}

export interface CreateFxRateDto {
  from_currency_code: string;
  to_currency_code: string;
  rate: number;
  rate_date?: string;
}

export interface FxSettingsDto {
  auto_fetch?: boolean;
  fetch_interval_hours?: number;
  max_stale_days?: number;
}

export interface FxFetchResultDto {
  fetched_at: string;
  rate_date: string;
  saved: { currency_code: string; rate: string }[];
  kept_manual: string[];
  missing: string[];
}

export interface FxRateParams {
  currency?: string;
  source?: RateSource;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}
