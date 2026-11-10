import {
  useMemo,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  MODULE_CODES,
  useModuleCodes,
} from "./governance-api";

import {
  moduleLabel,
} from "./governance.logic";

/*
 * ==========================================
 * ORGANISATION GOVERNANCE — SHARED HOOKS
 * ==========================================
 *
 * Texts: restaurant/organization → governance.
 */
export function useGt() {
  return useTranslation("restaurant/organization", { keyPrefix: "governance" });
}

export const useLanguage = () => i18n.resolvedLanguage ?? "en";

/*
 * Branch names for any branch_id a reply
 * carries (never the id itself).
 */
export function useBranchNames() {
  const { branches } = useBranchContext();
  const byId = useMemo(() => new Map(branches.map((branch) => [branch.id, branch])), [branches]);

  return {
    branches,
    byId,
    nameOf: (id: string | null | undefined) => (id ? byId.get(id)?.name ?? "—" : "—"),
  };
}

/*
 * Module codes labelled by name (GET
 * /glue/module-codes); the bare code only if
 * the list can't be read.
 */
export function useModules() {
  const query = useModuleCodes();
  const language = useLanguage();
  const modules = useMemo(() => {
    const rows = query.data ?? [];

    return rows.length ? rows : MODULE_CODES.map((code) => ({ code }));
  }, [query.data]);

  return { modules, labelOf: (code: string | null | undefined) => moduleLabel(modules, code, language) };
}
