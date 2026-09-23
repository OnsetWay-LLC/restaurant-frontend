import type {
  AuthApiError,
  AuthErrorCode,
} from "../types";

/*
 * ==========================================
 * INTERNAL HELPERS
 * ==========================================
 */

function isRecord(
  value:
    unknown,
): value is Record<
  string,
  unknown
> {
  return (
    typeof value ===
      "object" &&
    value !==
      null
  );
}

/*
 * Backend error codes we currently know
 * from the agreed Auth Contract.
 */
const AUTH_ERROR_CODES =
  new Set<AuthErrorCode>([
    "INVALID_CREDENTIALS",

    "SEC_ACCOUNT_LOCKED",

    "INVALID_MFA_CODE",

    "MFA_CODE_EXPIRED",

    "INVALID_MFA_CHALLENGE",

    "MFA_EMAIL_NOT_AVAILABLE",

    "MFA_RESEND_TOO_SOON",

    "MFA_TOO_MANY_ATTEMPTS",

    "EMAIL_DELIVERY_FAILED",

    "EMAIL_SERVICE_NOT_CONFIGURED",

    "SEC_SESSION_REVOKED",

    "INVALID_OR_EXPIRED_RESET_TOKEN",

    "VALIDATION_ERROR",

    "NETWORK_ERROR",

    "UNKNOWN",
  ]);

function toAuthErrorCode(
  value:
    unknown,
): AuthErrorCode {
  if (
    typeof value ===
      "string" &&
    AUTH_ERROR_CODES.has(
      value as AuthErrorCode,
    )
  ) {
    return value as AuthErrorCode;
  }

  return "UNKNOWN";
}

/*
 * ==========================================
 * MAP API ERROR
 * ==========================================
 *
 * We intentionally accept unknown here.
 *
 * UI should never need to understand
 * Axios-specific error structures.
 */
export function mapAuthApiError(
  error:
    unknown,
): AuthApiError {
  if (
    !isRecord(
      error,
    )
  ) {
    return {
      status:
        null,

      code:
        "UNKNOWN",
    };
  }

  /*
   * Axios network errors normally
   * have no response object.
   */
  const response =
    error.response;

  if (
    !isRecord(
      response,
    )
  ) {
    return {
      status:
        null,

      code:
        "NETWORK_ERROR",

      message:
        typeof error.message ===
          "string"
          ? error.message
          : undefined,
    };
  }

  const status =
    typeof response.status ===
      "number"
      ? response.status
      : null;

  const data =
    isRecord(
      response.data,
    )
      ? response.data
      : {};

  let code =
    toAuthErrorCode(
      data.code,
    );

  /*
   * Validation failures may not always
   * contain one of our named auth codes.
   */
  if (
    code ===
      "UNKNOWN" &&
    status ===
      400
  ) {
    code =
      "VALIDATION_ERROR";
  }

  return {
    status,

    code,

    message:
      typeof data.message ===
        "string"
        ? data.message
        : undefined,

    retryAfterSeconds:
      typeof data
        .retry_after_seconds ===
        "number"
        ? data
            .retry_after_seconds
        : undefined,

    attemptsRemaining:
      typeof data
        .attempts_remaining ===
        "number"
        ? data
            .attempts_remaining
        : undefined,
  };
}