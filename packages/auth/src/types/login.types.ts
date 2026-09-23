import type {
  AuthChallenge,
} from "./auth-flow.types";

import type {
  AuthSession,
} from "./auth-session.types";

/*
 * ==========================================
 * LOGIN REQUEST
 * ==========================================
 *
 * Exact logical data required
 * by POST /auth/login.
 */
export interface LoginRequest {
  email:
    string;

  password:
    string;
}

/*
 * ==========================================
 * AUTHENTICATED LOGIN
 * ==========================================
 *
 * Backend returned:
 *
 * access_token
 * refresh_token
 * expires_at
 * session_id
 * user
 */
export interface AuthenticatedLoginResult {
  nextStep:
    "AUTHENTICATED";

  session:
    AuthSession;
}

/*
 * ==========================================
 * MFA REQUIRED
 * ==========================================
 *
 * Password authentication succeeded,
 * but authentication is NOT complete yet.
 *
 * Backend already sent Email OTP.
 */
export interface MfaRequiredLoginResult {
  nextStep:
    "MFA_REQUIRED";

  method:
    "email";

  challenge:
    AuthChallenge;
}

/*
 * ==========================================
 * LOGIN RESULT
 * ==========================================
 */
export type LoginResult =
  | AuthenticatedLoginResult
  | MfaRequiredLoginResult;

/*
 * ==========================================
 * TEMPORARY COMPATIBILITY ALIASES
 * ==========================================
 */
export type LoginResponse =
  LoginResult;

export type AuthenticatedLoginResponse =
  AuthenticatedLoginResult;

export type MfaRequiredLoginResponse =
  MfaRequiredLoginResult;