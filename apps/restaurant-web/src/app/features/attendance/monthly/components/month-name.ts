import {
  i18n,
} from "@onsetway/i18n";

import {
  formatMonth,
} from "../../../../lib/calendar-day";

/*
 * "2026-09" → "September 2026" in the user's
 * language.
 */
export function monthName(period: string): string {
  return formatMonth(`${period}-01`, i18n.resolvedLanguage ?? "en");
}
