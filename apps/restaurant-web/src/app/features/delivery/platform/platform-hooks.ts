import {
  useMemo,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useProviders,
} from "../providers/providers.queries";

import type {
  Provider,
} from "../providers/providers.types";

/*
 * Active delivery companies + names of
 * branches and companies by id (rows may
 * come without names).
 */
export function usePlatformLookups() {
  const providers = useProviders({ status: "active", page: 1, limit: 100 });
  const { branches } = useBranchContext();

  return useMemo(() => {
    const list: Provider[] = providers.data?.items ?? [];
    const providerName = new Map(list.map((provider) => [provider.id, provider.name]));
    const branchName = new Map(branches.map((branch) => [branch.id, branch.name]));

    for (const provider of list) {
      for (const branch of provider.branches) {
        if (branch.branchName && !branchName.has(branch.branchId)) branchName.set(branch.branchId, branch.branchName);
      }
    }

    return {
      providers: list,
      loading: providers.isPending,
      providerName: (id: string | null | undefined, fallback?: string | null) => fallback || (id ? providerName.get(id) : undefined) || "—",
      branchName: (id: string | null | undefined, fallback?: string | null) => fallback || (id ? branchName.get(id) : undefined) || "—",
      branches,
    };
  }, [providers.data, providers.isPending, branches]);
}

/*
 * An action code from the queue → its name.
 */
export function useActionLabel() {
  const { t } = useTranslation("restaurant/delivery");

  return (action: string) => t(`platform.actions.${action}`, { defaultValue: action.replace(/_/g, " ") });
}
