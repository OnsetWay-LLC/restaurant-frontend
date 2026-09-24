import {
  toApiError,
} from "@onsetway/api-client";

import type {
  ErrorPageKind,
} from "./error-page-catalog";

/*
 * ==========================================
 * ERROR → PAGE KIND
 * ==========================================
 *
 * Turns anything thrown by an API call into
 * the page the user should see.
 *
 * network  → offline
 * 503      → serviceUnavailable
 * 403      → forbidden
 * 404      → notFound
 * other    → serverError
 */
export function errorPageKindFromError(
  error:
    unknown,
): ErrorPageKind {
  const apiError =
    toApiError(
      error,
    );

  if (
    apiError.kind ===
    "network"
  ) {
    return "offline";
  }

  switch (
    apiError.status
  ) {
    case 503:
      return "serviceUnavailable";

    case 403:
      return "forbidden";

    case 404:
      return "notFound";

    default:
      return "serverError";
  }
}

/*
 * ==========================================
 * SUPPORT REFERENCE
 * ==========================================
 *
 * Backend code when present
 * (e.g. PERMISSION_DENIED), otherwise
 * HTTP_<status>.
 */
export function errorReferenceFromError(
  error:
    unknown,
): string | null {
  const apiError =
    toApiError(
      error,
    );

  if (apiError.code) {
    return apiError.code;
  }

  if (
    apiError.status !==
    null
  ) {
    return `HTTP_${apiError.status}`;
  }

  return null;
}
