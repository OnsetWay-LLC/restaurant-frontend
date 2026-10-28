/*
 * ==========================================
 * PHONE NUMBERS (international format)
 * ==========================================
 *
 * The Backend stores "+<country code><number>",
 * 7–15 digits (e.g. +962791234567). It removes
 * spaces / dashes / brackets and turns "00…"
 * into "+…" — we do the same while typing, so
 * people see what will be saved.
 *
 * Numbers saved before the rule (0790000000)
 * stay as they are until edited: isLegacyPhone
 * spots them.
 */

/*
 * ISO country → calling code (no "+").
 */
export const CALLING_CODES: Readonly<Record<string, string>> = {
  AE: "971", AF: "93", AL: "355", AM: "374", AO: "244", AR: "54", AT: "43",
  AU: "61", AZ: "994", BA: "387", BD: "880", BE: "32", BG: "359", BH: "973",
  BR: "55", BY: "375", CA: "1", CH: "41", CL: "56", CN: "86", CO: "57",
  CY: "357", CZ: "420", DE: "49", DJ: "253", DK: "45", DZ: "213", EC: "593",
  EE: "372", EG: "20", ER: "291", ES: "34", ET: "251", FI: "358", FR: "33",
  GB: "44", GE: "995", GH: "233", GR: "30", HK: "852", HR: "385", HU: "36",
  ID: "62", IE: "353", IN: "91", IQ: "964", IR: "98", IS: "354", IT: "39",
  JO: "962", JP: "81", KE: "254", KG: "996", KR: "82", KW: "965", KZ: "7",
  LB: "961", LK: "94", LT: "370", LU: "352", LV: "371", LY: "218", MA: "212",
  MD: "373", ME: "382", MK: "389", MR: "222", MT: "356", MV: "960", MX: "52",
  MY: "60", NG: "234", NL: "31", NO: "47", NP: "977", NZ: "64", OM: "968",
  PE: "51", PH: "63", PK: "92", PL: "48", PS: "970", PT: "351", QA: "974",
  RO: "40", RS: "381", RU: "7", SA: "966", SD: "249", SE: "46", SG: "65",
  SI: "386", SK: "421", SO: "252", SS: "211", SY: "963", TH: "66", TN: "216",
  TR: "90", TW: "886", UA: "380", UG: "256", US: "1", UY: "598", UZ: "998",
  VE: "58", VN: "84", YE: "967", ZA: "27",
};

/*
 * Where one calling code serves several
 * countries, the one people expect.
 */
const PREFERRED: Readonly<Record<string, string>> = {
  "1": "US",
  "7": "RU",
};

export const PHONE_PATTERN = /^\+\d{7,15}$/;

/*
 * Digits only, plus a leading "+" if there.
 * "00" at the start means "+".
 */
function clean(raw: string): string {
  const trimmed = raw.trim();
  const plus = trimmed.startsWith("+");
  let digits = trimmed.replace(/\D/g, "");

  if (!plus && digits.startsWith("00")) {
    return `+${digits.slice(2)}`;
  }

  return plus ? `+${digits}` : digits;
}

/*
 * What will be saved:
 * - ""                     → ""
 * - "+962 79-123 4567"     → "+962791234567"
 * - "00962791234567"       → "+962791234567"
 * - "0791234567" (JO)      → "+962791234567"
 * - "791234567"  (JO)      → "+962791234567"
 */
export function normalizePhone(
  raw: string,
  country: string,
): string {
  const value = clean(raw);

  if (!value) {
    return "";
  }

  if (value.startsWith("+")) {
    return value;
  }

  const code = CALLING_CODES[country.toUpperCase()];

  if (!code) {
    return value;
  }

  const national = value.replace(/^0+/, "");

  return national ? `+${code}${national}` : "";
}

export function isValidPhone(value: string): boolean {
  return PHONE_PATTERN.test(value);
}

/*
 * Saved before the international rule
 * (e.g. "0790000000").
 */
export function isLegacyPhone(value: string | null | undefined): boolean {
  return Boolean(value && value.trim()) && !isValidPhone(clean(value ?? ""));
}

/*
 * "+962791234567" → { country: "JO",
 * national: "791234567" }. Longest calling
 * code wins. Unknown → country null.
 */
export function splitPhone(value: string): {
  country: string | null;
  national: string;
} {
  const cleaned = clean(value);

  if (!cleaned.startsWith("+")) {
    return { country: null, national: cleaned };
  }

  const digits = cleaned.slice(1);

  for (let length = 3; length >= 1; length -= 1) {
    const code = digits.slice(0, length);
    const countries = Object.keys(CALLING_CODES).filter(
      (country) => CALLING_CODES[country] === code,
    );

    if (countries.length > 0) {
      return {
        country: PREFERRED[code] && countries.includes(PREFERRED[code])
          ? PREFERRED[code]
          : countries[0],
        national: digits.slice(length),
      };
    }
  }

  return { country: null, national: digits };
}

/*
 * For reading: "+962 79 123 4567" style
 * (code, then groups of 2–4). Legacy numbers
 * are shown as saved.
 */
export function formatPhone(value: string | null | undefined): string {
  if (!value) {
    return "";
  }

  if (!isValidPhone(value)) {
    return value;
  }

  const { country, national } = splitPhone(value);

  if (!country) {
    return value;
  }

  const code = CALLING_CODES[country];
  const groups =
    national.length <= 7
      ? [national.slice(0, 3), national.slice(3)]
      : [
          national.slice(0, national.length - 7),
          national.slice(-7, -4),
          national.slice(-4),
        ];

  return `+${code} ${groups.filter(Boolean).join(" ")}`;
}
