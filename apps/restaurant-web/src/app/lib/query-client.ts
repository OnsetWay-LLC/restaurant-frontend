import {
  QueryClient,
} from "@tanstack/react-query";

import {
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * SHARED QUERY CLIENT
 * ==========================================
 *
 * One cache for the Restaurant app.
 *
 * - retry once, but never on 401 / 403 / 404
 *   (retrying cannot fix them)
 * - data is "fresh" for 30s: switching pages
 *   back and forth does not refetch
 */
const NO_RETRY_STATUSES =
  new Set([
    400,
    401,
    403,
    404,
    409,
    422,
  ]);

export const queryClient =
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime:
          30_000,

        refetchOnWindowFocus:
          false,

        retry: (
          failureCount,
          error,
        ) => {
          const status =
            toApiError(
              error,
            ).status;

          if (
            status !== null &&
            NO_RETRY_STATUSES.has(
              status,
            )
          ) {
            return false;
          }

          return failureCount < 1;
        },
      },

      mutations: {
        retry: false,
      },
    },
  });
