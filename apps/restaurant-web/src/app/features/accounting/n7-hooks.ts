import {
  formatDate,
  i18n,
} from "@onsetway/i18n";

import {
  useBranchContext,
} from "../../branch/branch-context";

/*
 * ==========================================
 * N7_ACC — SMALL HOOKS
 * ==========================================
 */
export function useBranchName() {
  const { branches } = useBranchContext();

  return (id: string | null | undefined) => (id ? (branches.find((branch) => branch.id === id)?.name ?? "—") : "—");
}

export function useDay() {
  const language = i18n.resolvedLanguage ?? "en";

  return (value: string | null | undefined) => (value ? formatDate(value, language) : "—");
}

/*
 * "2026-09" in the reader's language.
 */
export function useMonthLabel() {
  const language = i18n.resolvedLanguage ?? "en";

  return (month: string | null | undefined) => {
    if (!month) return "—";

    const [year, value] = month.split("-").map(Number);

    if (!year || !value) return month;

    return new Intl.DateTimeFormat(language, { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(year, value - 1, 1)));
  };
}
