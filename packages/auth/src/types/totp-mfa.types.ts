import type {
  AuthSession,
} from "./auth-session.types";

export interface StartMfaSetupRequest {
  challengeId:
    string;
}

export interface StartMfaSetupResult {
  challengeId:
    string;

  otpauthUri:
    string;

  manualEntryKey:
    string;

  issuer:
    string;

  accountLabel:
    string;

  digits:
    6;

  periodSeconds:
    30;

  expiresAt:
    string;
}

export interface ConfirmMfaSetupRequest {
  challengeId:
    string;

  code:
    string;
}

export interface ConfirmMfaSetupResult {
  status:
    "MFA_ENABLED";

  session:
    AuthSession;
}

export interface VerifyMfaRequest {
  challengeId:
    string;

  code:
    string;
}

export interface VerifyMfaResult {
  status:
    "VERIFIED";

  session:
    AuthSession;
}