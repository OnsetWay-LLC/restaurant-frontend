import {
  describe,
  expect,
  it,
} from "vitest";

import {
  generatePassword,
  isPasswordPolicyMet,
} from "./password-policy";

describe("password policy", () => {
  it("accepts a password with every rule met", () => {
    expect(isPasswordPolicyMet("Temp@12345")).toBe(true);
  });

  it("rejects passwords missing any rule", () => {
    expect(isPasswordPolicyMet("temp@12345")).toBe(false);
    expect(isPasswordPolicyMet("TEMP@12345")).toBe(false);
    expect(isPasswordPolicyMet("Temp@abcde")).toBe(false);
    expect(isPasswordPolicyMet("Temp12345")).toBe(false);
    expect(isPasswordPolicyMet("Te@1")).toBe(false);
  });
});

describe("generatePassword", () => {
  it("always meets the policy (100 runs)", () => {
    for (let run = 0; run < 100; run += 1) {
      const password = generatePassword();

      expect(password).toHaveLength(12);
      expect(isPasswordPolicyMet(password)).toBe(true);
    }
  });

  it("never goes below the minimum length", () => {
    expect(generatePassword(4)).toHaveLength(8);
  });

  it("gives a different password each time", () => {
    expect(generatePassword()).not.toBe(generatePassword());
  });

  it("leaves out look-alike characters", () => {
    for (let run = 0; run < 50; run += 1) {
      expect(generatePassword(40)).not.toMatch(/[0O1lIo]/);
    }
  });
});
