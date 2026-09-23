export type AuthNextStep =
  | "AUTHENTICATED"
  | "MFA_REQUIRED";

/*
 * ==========================================
 * MFA CHALLENGE
 * ==========================================
 *
 * Internal frontend representation.
 *
 * Backend sends:
 *
 * challenge_token
 * destination
 * challenge_expires_at
 * code_expires_at
 *
 * Later auth.api.ts will map snake_case
 * from Backend to camelCase here.
 */
export interface AuthChallenge {
  /*
   * Temporary token used ONLY
   * during the MFA flow.
   *
   * It is NOT an access token.
   */
  challengeToken:
    string;

  /*
   * Masked email returned by Backend.
   *
   * Example:
   *
   * u***@company.com
   */
  destination:
    string;

  /*
   * Expiration of the whole
   * pre-authentication challenge.
   */
  challengeExpiresAt:
    string;

  /*
   * Expiration of the currently
   * issued email OTP.
   */
  codeExpiresAt:
    string;
}