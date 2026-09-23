import type {
  AuthChallenge,
} from "./auth-flow.types";

import type {
  AuthSession,
} from "./auth-session.types";

/*
 * ==========================================
 * VERIFY EMAIL OTP
 * ==========================================
 *
 * POST /security/mfa/verify
 *
 * challengeToken is NOT part of this body.
 * It will be sent through Authorization header.
 */
export interface VerifyEmailOtpRequest {
  code:
    string;
}

export interface VerifyEmailOtpResult {
  session:
    AuthSession;
}

/*
 * ==========================================
 * RESEND EMAIL OTP
 * ==========================================
 *
 * POST /security/mfa/resend
 *
 * Request body:
 * none
 *
 * Current challenge token goes
 * in Authorization header.
 *
 * IMPORTANT:
 * Backend returns a NEW challenge token.
 */
export interface ResendEmailOtpResult {
  challenge:
    AuthChallenge;
}