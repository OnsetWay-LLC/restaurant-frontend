import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  useBranchContext,
} from "../../../branch/branch-context";

/*
 * Tax engine screens: the accounting
 * translator, the current language and a
 * branch's name (never its id).
 */
export const useTx = () => useTranslation("restaurant/accounting").t;

export const lang = () => i18n.resolvedLanguage ?? "en";

export function useBranchLabel() {
  const { branches } = useBranchContext();

  return (id: string | null | undefined) => (id ? (branches.find((branch) => branch.id === id)?.name ?? "—") : "—");
}
