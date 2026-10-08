import {
  createContext,
  useContext,
  useMemo,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

/*
 * ==========================================
 * BRANCH TIME ZONES
 * ==========================================
 *
 * Attendance times are read in the BRANCH's
 * zone, not the device's. Each app says which
 * zones it knows (Restaurant: its branch list;
 * Platform: the accessible branches) through
 * <BranchZonesProvider>.
 */
export interface BranchZone {
  id: string;
  timezoneCode: string;
}

export const BranchZonesContext =
  createContext<readonly BranchZone[]>([]);

/*
 * Unknown branch → the first one known, then
 * the device.
 */
export function useBranchZone(branchId: string | null | undefined): string {
  const zones =
    useContext(BranchZonesContext);

  return (
    zones.find((branch) => branch.id === branchId)?.timezoneCode ??
    zones[0]?.timezoneCode ??
    Intl.DateTimeFormat().resolvedOptions().timeZone
  );
}

/*
 * Weekday names, index = day number
 * (0 = Sunday), in the user's language.
 */
export function useDayNames(style: "short" | "long" = "short"): string[] {
  const locale =
    i18n.resolvedLanguage ??
    "en";

  return useMemo(
    () =>
      Array.from({ length: 7 }, (_, day) =>
        new Intl.DateTimeFormat(locale, { weekday: style, timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4 + day))),
      ),
    [locale, style],
  );
}
