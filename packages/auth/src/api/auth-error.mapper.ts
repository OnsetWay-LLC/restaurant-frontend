import {
  toApiError,
} from "@onsetway/api-client";

import type {
  AuthApiError,
  AuthErrorCode,
} from "../types";

/*
 * Backend error codes we currently know
 * from the agreed Auth Contract.
 */
const AUTH_ERROR_CODES =
  new Set<AuthErrorCode>([
    "INVALID_CREDENTIALS",

    "SEC_ACCOUNT_LOCKED",

    "EMAIL_NOT_VERIFIED",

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

    "INVALID_OR_EXPIRED_VERIFICATION_TOKEN",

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
 * Built on the shared ApiError shape from
 * @onsetway/api-client, then narrowed to
 * the codes the Auth Contract defines.
 */
export function mapAuthApiError(
  error:
    unknown,
): AuthApiError {
  const apiError =
    toApiError(
      error,
    );

  if (
    apiError.kind ===
    "unknown"
  ) {
    return {
      status:
        null,

      code:
        "UNKNOWN",
    };
  }

  /*
   * No response: offline, server down,
   * timeout.
   */
  if (
    apiError.kind ===
    "network"
  ) {
    return {
      status:
        null,

      code:
        "NETWORK_ERROR",

      message:
        apiError.message,
    };
  }

  const status =
    apiError.status;

  const data =
    apiError.data;

  let code =
    toAuthErrorCode(
      apiError.code,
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