/*
 * ==========================================
 * API ERROR
 * ==========================================
 *
 * One normalized error shape for every
 * package and app.
 *
 * UI code should never need to understand
 * Axios-specific error structures.
 *
 * kind:
 *
 * network → no response (offline, DNS,
 *           CORS, server down, timeout)
 * http    → Backend answered with 4xx/5xx
 * unknown → not an HTTP error at all
 */
export type ApiErrorKind =
  | "network"
  | "http"
  | "unknown";

export interface ApiError {
  kind:
    ApiErrorKind;

  /*
   * HTTP status, or null when there
   * was no response.
   */
  status:
    number
    | null;

  /*
   * Backend `code` field, e.g.
   * PERMISSION_DENIED or
   * SEC_SESSION_REVOKED.
   */
  code:
    string
    | null;

  message?:
    string;

  /*
   * Raw Backend body, for feature-specific
   * fields such as retry_after_seconds or
   * missing_permissions.
   */
  data:
    Record<string, unknown>;
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value ===
      "object" &&
    value !==
      null
  );
}

export function isApiError(
  value: unknown,
): value is ApiError {
  return (
    isRecord(value) &&
    (value.kind === "network" ||
      value.kind === "http" ||
      value.kind === "unknown") &&
    "status" in value &&
    "code" in value &&
    isRecord(value.data)
  );
}

/*
 * ==========================================
 * TO API ERROR
 * ==========================================
 *
 * Accepts anything thrown by Axios (or an
 * already-normalized ApiError).
 */
export function toApiError(
  error: unknown,
): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (!isRecord(error)) {
    return {
      kind: "unknown",
      status: null,
      code: null,
      data: {},
    };
  }

  const message =
    typeof error.message ===
    "string"
      ? error.message
      : undefined;

  const response =
    error.response;

  /*
   * Axios request that never got a
   * response.
   */
  if (!isRecord(response)) {
    return {
      kind:
        "request" in error ||
        error.isAxiosError === true
          ? "network"
          : "unknown",
      status: null,
      code: null,
      message,
      data: {},
    };
  }

  const data =
    isRecord(response.data)
      ? response.data
      : {};

  return {
    kind: "http",

    status:
      typeof response.status ===
      "number"
        ? response.status
        : null,

    code:
      typeof data.code ===
      "string"
        ? data.code
        : null,

    message:
      typeof data.message ===
      "string"
        ? data.message
        : message,

    data,
  };
}
