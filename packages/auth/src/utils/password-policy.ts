export const PASSWORD_MIN_LENGTH =
  8;

export const passwordUppercasePattern =
  /[A-Z]/;

export const passwordLowercasePattern =
  /[a-z]/;

export const passwordNumberPattern =
  /[0-9]/;

export const passwordSpecialCharacterPattern =
  /[^A-Za-z0-9]/;

export interface PasswordRequirementChecks {
  minLength:
    boolean;

  uppercase:
    boolean;

  lowercase:
    boolean;

  number:
    boolean;

  specialCharacter:
    boolean;
}

export function getPasswordRequirementChecks(
  password: string,
): PasswordRequirementChecks {
  return {
    minLength:
      password.length >=
      PASSWORD_MIN_LENGTH,

    uppercase:
      passwordUppercasePattern
        .test(
          password,
        ),

    lowercase:
      passwordLowercasePattern
        .test(
          password,
        ),

    number:
      passwordNumberPattern
        .test(
          password,
        ),

    specialCharacter:
      passwordSpecialCharacterPattern
        .test(
          password,
        ),
  };
}