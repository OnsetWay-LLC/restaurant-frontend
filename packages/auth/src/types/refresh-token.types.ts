

export interface RefreshTokenRequest {
  refreshToken:
    string;
}

export interface RefreshTokenResult {
  accessToken:
    string;

  refreshToken:
    string;

  expiresAt:
    string;

  sessionId:
    string;
}