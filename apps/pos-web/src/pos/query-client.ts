import {
  QueryClient,
} from "@tanstack/react-query";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  persistPosQueries,
} from "./offline/query-cache";

/*
 * ==========================================
 * POS QUERY CLIENT
 * ==========================================
 *
 * offlineFirst: a fetch is tried even when the
 * browser says offline, and a failure keeps
 * the last data (restored from this device's
 * cache at start). No retry on answers a retry
 * can't fix.
 */
const NO_RETRY = new Set([400, 401, 403, 404, 409, 422, 423]);

export const posQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: "offlineFirst",
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => {
        const api = toApiError(error);

        if (api.kind === "network") return false;
        if (api.status !== null && NO_RETRY.has(api.status)) return false;

        return count < 1;
      },
    },
    mutations: {
      networkMode: "offlineFirst",
      retry: false,
    },
  },
});

let persisting = false;

export function startQueryPersistence() {
  if (persisting) return;

  persisting = true;
  persistPosQueries(posQueryClient);
}
