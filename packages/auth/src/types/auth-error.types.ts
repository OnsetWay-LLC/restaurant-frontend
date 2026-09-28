/*
 * ==========================================
 * BACKEND AUTH ERROR CODES
 * ==========================================
 *
 * Keep these aligned with Backend contract.
 */
export type AuthErrorCode =
  /*
   * Login
   */
  | "INVALID_CREDENTIALS"

  | "SEC_ACCOUNT_LOCKED"

  /*
   * 403 — correct password, email not
   * verified yet (Email Verification v1.3)
   */
  | "EMAIL_NOT_VERIFIED"

  /*
   * MFA
   */
  | "INVALID_MFA_CODE"

  | "MFA_CODE_EXPIRED"

  | "INVALID_MFA_CHALLENGE"

  | "MFA_EMAIL_NOT_AVAILABLE"

  | "MFA_RESEND_TOO_SOON"

  | "MFA_TOO_MANY_ATTEMPTS"

  | "EMAIL_DELIVERY_FAILED"

  | "EMAIL_SERVICE_NOT_CONFIGURED"

  /*
   * Session
   */
  | "SEC_SESSION_REVOKED"

  /*
   * Password Reset
   */
  | "INVALID_OR_EXPIRED_RESET_TOKEN"

  /*
   * Email verification link
   */
  | "INVALID_OR_EXPIRED_VERIFICATION_TOKEN"

  /*
   * Frontend-normalized errors
   */
  | "VALIDATION_ERROR"

  | "NETWORK_ERROR"

  | "UNKNOWN";

export interface AuthApiError {
  /*
   * HTTP status:
   *
   * 400
   * 401
   * 409
   * 423
   * 429
   * 503
   */
  status:
    number
    | null;

  code:
    AuthErrorCode;

  message?:
    string;

  /*
   * MFA_RESEND_TOO_SOON
   */
  retryAfterSeconds?:
    number;

  /*
   * INVALID_MFA_CODE
   */
  attemptsRemaining?:
    number;

  /*
   * Backend field-level
   * validation errors.
   */
  fieldErrors?: Record<
    string,
    string
  >;
}