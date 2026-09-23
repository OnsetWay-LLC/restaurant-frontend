import type {
  AuthChallenge,
} from "../types";

/*
 * ==========================================
 * PENDING MFA STATE
 * ==========================================
 *
 * Temporary in-memory state used only
 * between successful password validation
 * and Email OTP verification.
 *
 * IMPORTANT:
 *
 * This is NOT an authenticated session.
 *
 * challengeToken:
 * - is short-lived
 * - is not an access token
 * - must never appear in the URL
 */

let pendingMfaChallenge:
  AuthChallenge
  | null =
  null;

/*
 * ==========================================
 * SET
 * ==========================================
 */
export function setPendingMfaChallenge(
  challenge:
    AuthChallenge,
) {
  pendingMfaChallenge =
    challenge;
}

/*
 * ==========================================
 * GET
 * ==========================================
 */
export function getPendingMfaChallenge():
  AuthChallenge
  | null {
  return pendingMfaChallenge;
}

/*
 * ==========================================
 * CLEAR
 * ==========================================
 */
export function clearPendingMfaChallenge() {
  pendingMfaChallenge =
    null;
}

/*
 * ==========================================
 * EXISTS
 * ==========================================
 */
export function hasPendingMfaChallenge() {
  return (
    pendingMfaChallenge !==
    null
  );
}