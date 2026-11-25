import {
  useState,
} from "react";

import {
  todayDay,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useMoney,
} from "../../lib/money";

import {
  useReportTimeZones,
} from "../../lib/use-report-time-zone";

import type {
  PrintContext,
} from "./sales-print";

/*
 * ==========================================
 * SAL — SMALL HOOKS
 * ==========================================
 */
export function useBranchName() {
  const { branches } = useBranchContext();

  return (id: string | null | undefined) => (id ? (branches.find((branch) => branch.id === id)?.name ?? "—") : "—");
}

/*
 * The branch a new document starts on: the
 * one picked in the top bar, else the only one.
 */
export function useDefaultBranch(): string {
  const { selectedBranchId, branches } = useBranchContext();

  return selectedBranchId ?? (branches.length === 1 ? (branches[0]?.id ?? "") : "");
}

/*
 * Today, fixed for the life of the screen.
 */
export function useToday(): string {
  const [today] = useState(() => todayDay());

  return today;
}

export function useDay() {
  const language = i18n.resolvedLanguage ?? "en";

  return (value: string | null | undefined) => (value ? formatDate(value, language) : "—");
}

export function usePrintContext(): (extra: { branchId?: string | null; customerName: string }) => PrintContext {
  const { t } = useTranslation("restaurant/sales");
  const { format } = useMoney();
  const day = useDay();
  const branchName = useBranchName();
  const zoneOf = useReportTimeZones();

  return ({ branchId, customerName }) => ({
    t: (key, values) => t(key, values),
    money: (value) => format(value),
    day,
    dir: i18n.dir(),
    lang: i18n.resolvedLanguage ?? "en",
    branchName: branchName(branchId),
    customerName,
    timeZone: zoneOf(branchId),
  });
}
