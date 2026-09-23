/*
 * ==========================================
 * BACKEND AUTH API TYPES
 * ==========================================
 *
 * IMPORTANT:
 *
 * These types represent the Backend JSON
 * exactly as it is returned over HTTP.
 *
 * لذلك نترك snake_case هنا intentionally.
 *
 * باقي Frontend تستخدم camelCase
 * بعد المرور من auth.mapper.ts.
 */

/*
 * ==========================================
 * USER DTO
 * ==========================================
 */
export interface AuthUserApiDto {
  id: string;

  email: string;

  full_name: string;

  default_branch_id: string | null;

  must_change_password: boolean;

  mfa_enabled: boolean;
}

/*
 * ==========================================
 * LOGIN REQUEST
 * ==========================================
 *
 * POST /auth/login
 */
export interface LoginApiRequest {
  email: string;

  password: string;
}

/*
 * ==========================================
 * AUTHENTICATED SESSION RESPONSE
 * ==========================================
 *
 * Returned when Login is fully completed.
 *
 * This response is also returned after
 * successful Email OTP verification.
 */
export interface AuthSessionApiResponse {
  access_token: string;

  refresh_token: string;

  expires_at: string;

  session_id: string;

  user: AuthUserApiDto;
}

/*
 * ==========================================
 * MFA REQUIRED RESPONSE
 * ==========================================
 *
 * Password was correct,
 * but user is NOT authenticated yet.
 *
 * Backend has already sent the Email OTP.
 */
export interface MfaRequiredApiResponse {
  mfa_required: true;

  mfa_action: "verify";

  method: "email";

  destination: string;

  challenge_token: string;

  challenge_expires_at: string;

  code_expires_at: string;
}

/*
 * ==========================================
 * LOGIN RESPONSE
 * ==========================================
 *
 * POST /auth/login can return:
 *
 * 1. Authenticated session
 * 2. MFA challenge
 */
export type LoginApiResponse = AuthSessionApiResponse | MfaRequiredApiResponse;

/*
 * ==========================================
 * FORGOT PASSWORD
 * ==========================================
 *
 * POST /auth/forgot-password
 */

export interface ForgotPasswordApiRequest {
  email: string;
}

export interface ForgotPasswordApiResponse {
  success: boolean;

  message: string;
}
/*
 * ==========================================
 * VALIDATE RESET PASSWORD TOKEN
 * ==========================================
 *
 * POST /auth/reset-password/validate
 */

export interface ValidateResetTokenApiRequest {
  token:
    string;
}

export interface ValidateResetTokenApiResponse {
  valid:
    boolean;
}

/*
 * ==========================================
 * RESET PASSWORD
 * ==========================================
 *
 * POST /auth/reset-password
 */

export interface ResetPasswordApiRequest {
  token:
    string;

  new_password:
    string;
}

export interface ResetPasswordApiResponse {
  success:
    boolean;
}

/*
 * ==========================================
 * REFRESH TOKEN
 * ==========================================
 *
 * POST /auth/refresh
 *
 * No Authorization required.
 */
export interface RefreshTokenApiRequest {
  refresh_token:
    string;
}

export interface RefreshTokenApiResponse {
  access_token:
    string;

  refresh_token:
    string;

  expires_at:
    string;

  session_id:
    string;
}




/*
 * ==========================================
 * LOGOUT
 * ==========================================
 *
 * POST /auth/logout
 *
 * Authorization:
 * Bearer <access_token>
 *
 * No Body.
 */
export interface LogoutApiResponse {
  success:
    boolean;
}
/*
 * ==========================================
 * LOGOUT ALL
 * ==========================================
 *
 * POST /auth/logout-all
 *
 * Authorization:
 * Bearer <access_token>
 *
 * No Body.
 */
export interface LogoutAllApiResponse {
  success:
    boolean;
}