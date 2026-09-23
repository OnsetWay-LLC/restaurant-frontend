import type {
  LoginFormValues,
} from "../schemas";

/*
 * ==========================================
 * FORM TYPES
 * ==========================================
 */
export type LoginCredentials =
  LoginFormValues;

/*
 * ==========================================
 * AUTH FLOW
 * ==========================================
 */
export type {
  AuthChallenge,
  AuthNextStep,
} from "./auth-flow.types";

/*
 * ==========================================
 * AUTH USER
 * ==========================================
 */
export type {
  AuthUser,
} from "./auth-user.types";

/*
 * ==========================================
 * AUTH SESSION
 * ==========================================
 */
export type {
  AuthSession,
} from "./auth-session.types";

/*
 * ==========================================
 * LOGIN
 * ==========================================
 */
export type {
  LoginRequest,
  LoginResult,

  AuthenticatedLoginResult,
  MfaRequiredLoginResult,

  LoginResponse,
  AuthenticatedLoginResponse,
  MfaRequiredLoginResponse,
} from "./login.types";

/*
 * ==========================================
 * EMAIL OTP MFA
 * ==========================================
 */
export type {
  VerifyEmailOtpRequest,
  VerifyEmailOtpResult,

  ResendEmailOtpResult,
} from "./email-otp.types";

/*
 * ==========================================
 * REFRESH TOKEN
 * ==========================================
 */
export type {
  RefreshTokenRequest,
  RefreshTokenResult,
} from "./refresh-token.types";

/*
 * ==========================================
 * AUTH ACTIONS
 * ==========================================
 */
export type {
  AuthSuccessResponse,
} from "./auth-action.types";

/*
 * ==========================================
 * PASSWORD POLICY
 * ==========================================
 */
export type {
  PasswordPolicy,
} from "./password-policy.types";

/*
 * ==========================================
 * LEGACY MFA
 * ==========================================
 *
 * Temporary only.
 *
 * Will be removed when old
 * TOTP / Challenge pages are deleted.
 */
export type {
  MfaMethod,
} from "./mfa.types";
export * from "./forgot-password.types";
/*
 * ==========================================
 * FORGOT PASSWORD
 * ==========================================
 */


/*
 * ==========================================
 * RESET PASSWORD
 * ==========================================
 */
export type {
  ValidateResetTokenRequest,
  ValidateResetTokenResponse,

  ResetPasswordRequest,
  ResetPasswordResponse,
} from "./reset-password.types";

/*
 * ==========================================
 * AUTH ERRORS
 * ==========================================
 */
export type {
  AuthApiError,
  AuthErrorCode,
} from "./auth-error.types";

