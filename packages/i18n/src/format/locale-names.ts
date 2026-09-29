/*
 * ==========================================
 * COUNTRY / CURRENCY / TIME ZONE NAMES
 * ==========================================
 *
 * The Backend stores ISO codes (JO, JOD,
 * Asia/Amman). People read names: the
 * browser's Intl gives them in every
 * supported language, so no translation
 * files are needed.
 *
 *   countryName("JO", "ar")    → "الأردن"
 *   currencyName("JOD", "en")  → "Jordanian Dinar"
 *   timeZoneLabel("Asia/Amman") → "Asia / Amman"
 *
 * Unknown code → the code itself (never a
 * blank cell).
 */

/*
 * ISO 3166-1 alpha-2 (Intl has no list of
 * regions, so the codes live here).
 */
export const COUNTRY_CODES = [
  "AD", "AE", "AF", "AG", "AI", "AL", "AM", "AO", "AQ", "AR", "AS", "AT",
  "AU", "AW", "AX", "AZ", "BA", "BB", "BD", "BE", "BF", "BG", "BH", "BI",
  "BJ", "BL", "BM", "BN", "BO", "BQ", "BR", "BS", "BT", "BV", "BW", "BY",
  "BZ", "CA", "CC", "CD", "CF", "CG", "CH", "CI", "CK", "CL", "CM", "CN",
  "CO", "CR", "CU", "CV", "CW", "CX", "CY", "CZ", "DE", "DJ", "DK", "DM",
  "DO", "DZ", "EC", "EE", "EG", "EH", "ER", "ES", "ET", "FI", "FJ", "FK",
  "FM", "FO", "FR", "GA", "GB", "GD", "GE", "GF", "GG", "GH", "GI", "GL",
  "GM", "GN", "GP", "GQ", "GR", "GS", "GT", "GU", "GW", "GY", "HK", "HM",
  "HN", "HR", "HT", "HU", "ID", "IE", "IM", "IN", "IO", "IQ", "IR",
  "IS", "IT", "JE", "JM", "JO", "JP", "KE", "KG", "KH", "KI", "KM", "KN",
  "KP", "KR", "KW", "KY", "KZ", "LA", "LB", "LC", "LI", "LK", "LR", "LS",
  "LT", "LU", "LV", "LY", "MA", "MC", "MD", "ME", "MF", "MG", "MH", "MK",
  "ML", "MM", "MN", "MO", "MP", "MQ", "MR", "MS", "MT", "MU", "MV", "MW",
  "MX", "MY", "MZ", "NA", "NC", "NE", "NF", "NG", "NI", "NL", "NO", "NP",
  "NR", "NU", "NZ", "OM", "PA", "PE", "PF", "PG", "PH", "PK", "PL", "PM",
  "PN", "PR", "PS", "PT", "PW", "PY", "QA", "RE", "RO", "RS", "RU", "RW",
  "SA", "SB", "SC", "SD", "SE", "SG", "SH", "SI", "SJ", "SK", "SL", "SM",
  "SN", "SO", "SR", "SS", "ST", "SV", "SX", "SY", "SZ", "TC", "TD", "TF",
  "TG", "TH", "TJ", "TK", "TL", "TM", "TN", "TO", "TR", "TT", "TV", "TW",
  "TZ", "UA", "UG", "UM", "US", "UY", "UZ", "VA", "VC", "VE", "VG", "VI",
  "VN", "VU", "WF", "WS", "YE", "YT", "ZA", "ZM", "ZW",
] as const;

/*
 * Used when the browser can't list them
 * (older engines): the region's usual ones.
 */
const FALLBACK_CURRENCIES = [
  "AED", "BHD", "CNY", "EGP", "EUR", "GBP", "IQD", "JOD", "KWD", "LBP",
  "MAD", "OMR", "QAR", "SAR", "SYP", "TND", "TRY", "USD",
];

const FALLBACK_TIME_ZONES = [
  "UTC", "Africa/Cairo", "Asia/Amman", "Asia/Baghdad", "Asia/Beirut",
  "Asia/Damascus", "Asia/Dubai", "Asia/Kuwait", "Asia/Qatar", "Asia/Riyadh",
  "Asia/Shanghai", "Europe/Berlin", "Europe/Istanbul", "Europe/London",
  "Europe/Paris", "America/New_York",
];

function displayName(
  type: "region" | "currency",
  code: string,
  locale: string,
): string {
  const normalized = code.trim().toUpperCase();

  if (!normalized) {
    return "";
  }

  try {
    return (
      new Intl.DisplayNames([locale], { type, fallback: "code" }).of(normalized) ??
      normalized
    );
  } catch {
    return normalized;
  }
}

export function countryName(code: string, locale: string): string {
  return displayName("region", code, locale);
}

export function currencyName(code: string, locale: string): string {
  return displayName("currency", code, locale);
}

/*
 * "America/Argentina/Buenos_Aires"
 *   → "America / Argentina / Buenos Aires"
 */
export function timeZoneLabel(timeZone: string): string {
  return timeZone.split("/").join(" / ").replace(/_/g, " ");
}

/*
 * "GMT+3" for a zone, now (follows summer
 * time). Unknown zone → "".
 */
export function timeZoneOffset(timeZone: string, now: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    })
      .formatToParts(now)
      .find((item) => item.type === "timeZoneName");

    return part?.value ?? "";
  } catch {
    return "";
  }
}

function supported(key: "currency" | "timeZone"): string[] | null {
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: string) => string[];
  };

  try {
    return intl.supportedValuesOf ? intl.supportedValuesOf(key) : null;
  } catch {
    return null;
  }
}

export interface CodeOption {
  value: string;
  label: string;

  /*
   * Extra words search should match (the code
   * itself, English name…).
   */
  keywords: string[];
}

function byLabel(locale: string) {
  return (a: CodeOption, b: CodeOption) => a.label.localeCompare(b.label, locale);
}

export function countryOptions(locale: string): CodeOption[] {
  return COUNTRY_CODES.map((code) => ({
    value: code,
    label: countryName(code, locale),
    keywords: [code, countryName(code, "en")],
  })).sort(byLabel(locale));
}

export function currencyOptions(locale: string): CodeOption[] {
  const codes = supported("currency") ?? FALLBACK_CURRENCIES;

  return codes
    .map((code) => ({
      value: code,
      label: `${currencyName(code, locale)} (${code})`,
      keywords: [code, currencyName(code, "en")],
    }))
    .sort(byLabel(locale));
}

export function timeZoneOptions(now: Date = new Date()): CodeOption[] {
  const zones = supported("timeZone") ?? FALLBACK_TIME_ZONES;

  return zones.map((zone) => {
    const offset = timeZoneOffset(zone, now);

    return {
      value: zone,
      label: offset ? `${timeZoneLabel(zone)} (${offset})` : timeZoneLabel(zone),
      keywords: [zone, offset],
    };
  });
}

/*
 * A saved value that is not in the list
 * (e.g. an old or custom code) stays
 * selectable instead of silently vanishing.
 */
export function withCurrentValue(
  options: CodeOption[],
  value: string | null | undefined,
  label: (code: string) => string = (code) => code,
): CodeOption[] {
  if (!value || options.some((option) => option.value === value)) {
    return options;
  }

  return [{ value, label: label(value), keywords: [value] }, ...options];
}
