import type {
  AuthChallenge,
  AuthSession,
  AuthUser,
  LoginResult,
  RefreshTokenResult,
} from "../types";

import type {
  AuthSessionApiResponse,
  AuthUserApiDto,
  LoginApiResponse,
  MfaRequiredApiResponse,
  RefreshTokenApiResponse,
} from "./auth-api.types";

/*
 * ==========================================
 * TYPE GUARD — MFA RESPONSE
 * ==========================================
 */
function isMfaRequiredApiResponse(
  response: LoginApiResponse,
): response is MfaRequiredApiResponse {
  return "mfa_required" in response && response.mfa_required === true;
}

/*
 * ==========================================
 * MAP USER
 * ==========================================
 */
export function mapAuthUser(user: AuthUserApiDto): AuthUser {
  return {
    id: user.id,

    email: user.email,

    fullName: user.full_name,

    defaultBranchId: user.default_branch_id,

    mustChangePassword: user.must_change_password,

    mfaEnabled: user.mfa_enabled,
  };
}

/*
 * ==========================================
 * MAP SESSION
 * ==========================================
 */
export function mapAuthSession(response: AuthSessionApiResponse): AuthSession {
  return {
    accessToken: response.access_token,

    refreshToken: response.refresh_token,

    expiresAt: response.expires_at,

    sessionId: response.session_id,

    user: mapAuthUser(response.user),
  };
}

/*
 * ==========================================
 * MAP MFA CHALLENGE
 * ==========================================
 */
export function mapMfaChallenge(
  response: MfaRequiredApiResponse,
): AuthChallenge {
  return {
    challengeToken: response.challenge_token,

    destination: response.destination,

    challengeExpiresAt: response.challenge_expires_at,

    codeExpiresAt: response.code_expires_at,
  };
}

/*
 * ==========================================
 * MAP LOGIN RESPONSE
 * ==========================================
 */
export function mapLoginResponse(response: LoginApiResponse): LoginResult {
  if (isMfaRequiredApiResponse(response)) {
    return {
      nextStep: "MFA_REQUIRED",

      method: "email",

      challenge: mapMfaChallenge(response),
    };
  }

  return {
    nextStep: "AUTHENTICATED",

    session: mapAuthSession(response),
  };
}

/*
 * ==========================================
 * MAP REFRESH RESPONSE
 * ==========================================
 */
export function mapRefreshTokenResponse(
  response: RefreshTokenApiResponse,
): RefreshTokenResult {
  return {
    accessToken: response.access_token,

    refreshToken: response.refresh_token,

    expiresAt: response.expires_at,

    sessionId: response.session_id,
  };
}
