export interface PasswordPolicy {
  minLength:
    number;

  requireUppercase:
    boolean;

  requireLowercase:
    boolean;

  requireNumber:
    boolean;

  requireSpecialCharacter:
    boolean;

  passwordHistoryCount:
    number;
}