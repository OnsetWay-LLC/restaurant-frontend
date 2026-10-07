import {
  useCallback,
  useMemo,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

/*
 * ==========================================
 * LIST STATE IN THE URL
 * ==========================================
 *
 * ?search=ahmad&status=active&page=2
 *
 * Refresh, Back, or sharing the link keeps
 * exactly the same list. Changing the search
 * or a filter goes back to page 1.
 */
export interface ListUrlState {
  search: string;

  page: number;

  filters: Record<string, string>;
}

export function parseListParams(
  params: URLSearchParams,
  filterKeys: readonly string[],
): ListUrlState {
  const page = Number(params.get("page"));

  const filters: Record<string, string> = {};

  for (const key of filterKeys) {
    const value = params.get(key);

    if (value) {
      filters[key] = value;
    }
  }

  return {
    search: params.get("search") ?? "",
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    filters,
  };
}

/*
 * Returns the next params. Empty values are
 * removed; any change other than `page`
 * resets the page.
 */
export function updateListParams(
  params: URLSearchParams,
  changes: Record<string, string | number | null | undefined>,
): URLSearchParams {
  const next = new URLSearchParams(params);

  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === "" || (key === "page" && value === 1)) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
  }

  if (!("page" in changes)) {
    next.delete("page");
  }

  return next;
}

export function useListUrlState(filterKeys: readonly string[] = []) {
  const [params, setParams] = useSearchParams();

  const keysSignature = filterKeys.join("|");

  const state = useMemo(
    () => parseListParams(params, keysSignature ? keysSignature.split("|") : []),
    [params, keysSignature],
  );

  const update = useCallback(
    (changes: Record<string, string | number | null | undefined>) => {
      setParams((current) => updateListParams(current, changes), { replace: true });
    },
    [setParams],
  );

  return {
    ...state,
    setSearch: (search: string) => update({ search }),
    setPage: (page: number) => update({ page }),
    setFilter: (key: string, value: string | null) => update({ [key]: value }),
    /*
     * Several at once (two setFilter calls in
     * a row would overwrite each other).
     */
    setFilters: (changes: Record<string, string | null>) => update(changes),
    clearAll: () =>
      update(
        Object.fromEntries(["search", ...filterKeys].map((key) => [key, null])),
      ),
  };
}
