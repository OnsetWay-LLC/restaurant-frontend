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

export function isPasswordPolicyMet(
  password: string,
): boolean {
  return Object.values(
    getPasswordRequirementChecks(
      password,
    ),
  ).every(Boolean);
}

/*
 * ==========================================
 * GENERATE PASSWORD (in the browser)
 * ==========================================
 *
 * App Access Contract v1.2 §2: the owner can
 * generate a strong initial password; the
 * Backend never generates or returns one.
 *
 * Uses crypto.getRandomValues. Always has an
 * uppercase, lowercase, number and symbol.
 * Look-alike characters (0 O o 1 l I) are
 * left out so it is easy to read out loud.
 */
const GENERATED_UPPERCASE =
  "ABCDEFGHJKLMNPQRSTUVWXYZ";

const GENERATED_LOWERCASE =
  "abcdefghijkmnpqrstuvwxyz";

const GENERATED_NUMBERS =
  "23456789";

const GENERATED_SYMBOLS =
  "!@#$%&*?-_+=";

function randomIndex(
  max: number,
): number {
  /*
   * Rejection sampling: no modulo bias.
   */
  const limit =
    Math.floor(
      0x100000000 / max,
    ) * max;

  const buffer =
    new Uint32Array(1);

  for (;;) {
    crypto.getRandomValues(
      buffer,
    );

    const value =
      buffer[0] ?? 0;

    if (value < limit) {
      return value % max;
    }
  }
}

function pick(
  characters: string,
): string {
  return characters.charAt(
    randomIndex(
      characters.length,
    ),
  );
}

export function generatePassword(
  length = 12,
): string {
  const size =
    Math.max(
      length,
      PASSWORD_MIN_LENGTH,
    );

  const all =
    GENERATED_UPPERCASE +
    GENERATED_LOWERCASE +
    GENERATED_NUMBERS +
    GENERATED_SYMBOLS;

  const characters = [
    pick(GENERATED_UPPERCASE),
    pick(GENERATED_LOWERCASE),
    pick(GENERATED_NUMBERS),
    pick(GENERATED_SYMBOLS),
  ];

  while (
    characters.length < size
  ) {
    characters.push(
      pick(all),
    );
  }

  /*
   * Fisher–Yates, so the four required
   * characters are not always first.
   */
  for (
    let index = characters.length - 1;
    index > 0;
    index -= 1
  ) {
    const swap =
      randomIndex(index + 1);

    const current =
      characters[index] ?? "";

    characters[index] =
      characters[swap] ?? "";

    characters[swap] =
      current;
  }

  return characters.join("");
}
