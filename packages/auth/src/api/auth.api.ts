import { getApiClient } from "@onsetway/api-client";

import type {
  ForgotPasswordRequest,
  ForgotPasswordResult,
  LoginRequest,
  LoginResult,
  ResendEmailOtpResult,
  ResetPasswordRequest,
  ResetPasswordResponse,
  ValidateResetTokenRequest,
  ValidateResetTokenResponse,
  VerifyEmailOtpRequest,
  VerifyEmailOtpResult,
  RefreshTokenRequest,
  RefreshTokenResult,
  AuthSuccessResponse,
} from "../types";

import type {
  AuthSessionApiResponse,
  ForgotPasswordApiRequest,
  ForgotPasswordApiResponse,
  LoginApiRequest,
  LoginApiResponse,
  MfaRequiredApiResponse,
  ResetPasswordApiRequest,
  ResetPasswordApiResponse,
  ValidateResetTokenApiRequest,
  ValidateResetTokenApiResponse,
  RefreshTokenApiRequest,
  RefreshTokenApiResponse,
  LogoutApiResponse,
  LogoutAllApiResponse,
} from "./auth-api.types";

import { mapAuthApiError } from "./auth-error.mapper";

import {
  mapAuthSession,
  mapLoginResponse,
  mapMfaChallenge,
  mapRefreshTokenResponse,
} from "./auth.mapper";

/*
 * ==========================================
 * LOGIN
 * ==========================================
 *
 * POST /auth/login
 *
 * No Authorization header.
 */
export async function login(request: LoginRequest): Promise<LoginResult> {
  const client = getApiClient();

  const body: LoginApiRequest = {
    email: request.email,

    password: request.password,
  };

  try {
    const { data } = await client.post<LoginApiResponse>("/auth/login", body);

    return mapLoginResponse(data);
  } catch (error) {
    throw mapAuthApiError(error);
  }
}
/*
 * ==========================================
 * VERIFY EMAIL OTP
 * ==========================================
 *
 * POST /security/mfa/verify
 *
 * Authorization:
 *
 * Bearer <challenge_token>
 *
 * Body:
 *
 * {
 *   code: "123456"
 * }
 */
export async function verifyEmailOtp(
  challengeToken: string,

  request: VerifyEmailOtpRequest,
): Promise<VerifyEmailOtpResult> {
  const client = getApiClient();

  try {
    const { data } = await client.post<AuthSessionApiResponse>(
      "/security/mfa/verify",

      {
        code: request.code,
      },

      {
        headers: {
          Authorization: `Bearer ${challengeToken}`,
        },
      },
    );

    return {
      session: mapAuthSession(data),
    };
  } catch (error) {
    throw mapAuthApiError(error);
  }
}
/*
 * ==========================================
 * RESEND EMAIL OTP
 * ==========================================
 *
 * POST /security/mfa/resend
 *
 * Authorization:
 *
 * Bearer <current_challenge_token>
 *
 * Body:
 *
 * none
 *
 * IMPORTANT:
 *
 * Backend returns a NEW challenge token.
 */
export async function resendEmailOtp(
  challengeToken: string,
): Promise<ResendEmailOtpResult> {
  const client = getApiClient();

  try {
    const { data } = await client.post<MfaRequiredApiResponse>(
      "/security/mfa/resend",

      undefined,

      {
        headers: {
          Authorization: `Bearer ${challengeToken}`,
        },
      },
    );

    return {
      challenge: mapMfaChallenge(data),
    };
  } catch (error) {
    throw mapAuthApiError(error);
  }
}

/*
 * ==========================================
 * FORGOT PASSWORD
 * ==========================================
 *
 * POST /auth/forgot-password
 *
 * No Authorization header.
 *
 * Backend always returns a generic
 * response whether the account exists
 * or not.
 */
export async function forgotPassword(
  request: ForgotPasswordRequest,
): Promise<ForgotPasswordResult> {
  const client = getApiClient();

  const body: ForgotPasswordApiRequest = {
    email: request.email,
  };

  try {
    const { data } = await client.post<ForgotPasswordApiResponse>(
      "/auth/forgot-password",
      body,
    );

    return {
      success: data.success,

      message: data.message,
    };
  } catch (error) {
    throw mapAuthApiError(error);
  }
}
/*
 * ==========================================
 * VALIDATE RESET PASSWORD TOKEN
 * ==========================================
 *
 * POST /auth/reset-password/validate
 *
 * No Authorization header.
 *
 * This endpoint does NOT change
 * the password.
 *
 * It only tells the Frontend whether
 * the reset token is currently valid.
 */
export async function validateResetPasswordToken(
  request: ValidateResetTokenRequest,
): Promise<ValidateResetTokenResponse> {
  const client = getApiClient();

  const body: ValidateResetTokenApiRequest = {
    token: request.token,
  };

  try {
    const { data } = await client.post<ValidateResetTokenApiResponse>(
      "/auth/reset-password/validate",
      body,
    );

    return {
      valid: data.valid,
    };
  } catch (error) {
    throw mapAuthApiError(error);
  }
}

/*
 * ==========================================
 * RESET PASSWORD
 * ==========================================
 *
 * POST /auth/reset-password
 *
 * No Authorization header.
 *
 * Body:
 *
 * {
 *   token,
 *   new_password
 * }
 *
 * confirmPassword is Frontend-only.
 */
export async function resetPassword(
  request: ResetPasswordRequest,
): Promise<ResetPasswordResponse> {
  const client = getApiClient();

  const body: ResetPasswordApiRequest = {
    token: request.token,

    new_password: request.newPassword,
  };

  try {
    const { data } = await client.post<ResetPasswordApiResponse>(
      "/auth/reset-password",
      body,
    );

    return {
      success: data.success,
    };
  } catch (error) {
    throw mapAuthApiError(error);
  }
}
/*
 * ==========================================
 * REFRESH AUTH SESSION
 * ==========================================
 *
 * POST /auth/refresh
 *
 * Refresh token rotation is enabled.
 *
 * After a successful refresh:
 *
 * old refresh token ❌
 * new refresh token ✅
 */

/*
 * ==========================================
 * REFRESH AUTH TOKEN
 * ==========================================
 *
 * POST /auth/refresh
 *
 * No Access Token.
 *
 * Authentication is done using the
 * refresh_token in the request body.
 */
export async function refreshToken(
  request: RefreshTokenRequest,
): Promise<RefreshTokenResult> {
  const client = getApiClient();

  const body: RefreshTokenApiRequest = {
    refresh_token: request.refreshToken,
  };

  try {
    const { data } = await client.post<RefreshTokenApiResponse>(
      "/auth/refresh",
      body,
    );

    return mapRefreshTokenResponse(data);
  } catch (error) {
    throw mapAuthApiError(error);
  }
}

/*
 * ==========================================
 * LOGOUT
 * ==========================================
 *
 * POST /auth/logout
 *
 * Protected endpoint.
 *
 * Authorization header is attached by the
 * shared API Client using the current
 * access token.
 *
 * No Body.
 *
 * Backend reads the current Session ID
 * from the access JWT `sid` claim.
 */
export async function logout(): Promise<AuthSuccessResponse> {
  const client = getApiClient();

  try {
    const { data } = await client.post<LogoutApiResponse>("/auth/logout");

    return {
      success: data.success,
    };
  } catch (error) {
    throw mapAuthApiError(error);
  }
}


/*
 * ==========================================
 * LOGOUT ALL
 * ==========================================
 *
 * POST /auth/logout-all
 *
 * Revokes ALL sessions belonging to
 * the currently authenticated user.
 *
 * Authorization header is attached by
 * @onsetway/api-client.
 *
 * No Body.
 */
export async function logoutAll():
  Promise<AuthSuccessResponse> {
  const client =
    getApiClient();

  try {
    const {
      data,
    } =
      await client.post<
        LogoutAllApiResponse
      >(
        "/auth/logout-all",
      );

    return {
      success:
        data.success,
    };
  } catch (
    error
  ) {
    throw mapAuthApiError(
      error,
    );
  }
}