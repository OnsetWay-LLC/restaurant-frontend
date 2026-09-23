/*
 * ==========================================
 * VALIDATE RESET TOKEN
 * ==========================================
 */

export interface ValidateResetTokenRequest {
  token:
    string;
}

export interface ValidateResetTokenResponse {
  valid:
    boolean;
}

/*
 * ==========================================
 * RESET PASSWORD
 * ==========================================
 */

export interface ResetPasswordRequest {
  token:
    string;

  newPassword:
    string;
}

export interface ResetPasswordResponse {
  success:
    boolean;
}