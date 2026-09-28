import {
  describe,
  expect,
  it,
} from "vitest";

import {
  changePasswordSchema,
} from "./change-password.schema";

function messages(values: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  const result = changePasswordSchema.safeParse(values);

  return result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join(".")}:${issue.message}`);
}

describe("changePasswordSchema", () => {
  it("accepts a valid change", () => {
    expect(
      messages({
        currentPassword: "Temp@12345",
        newPassword: "MyNew@Pass2026",
        confirmPassword: "MyNew@Pass2026",
      }),
    ).toEqual([]);
  });

  it("requires every field", () => {
    expect(messages({ currentPassword: "", newPassword: "", confirmPassword: "" })).toEqual(
      expect.arrayContaining([
        "currentPassword:auth.currentPasswordRequired",
        "newPassword:auth.newPasswordRequired",
        "confirmPassword:auth.confirmPasswordRequired",
      ]),
    );
  });

  it("enforces the policy on the new password", () => {
    expect(
      messages({ currentPassword: "x", newPassword: "weakpass", confirmPassword: "weakpass" }),
    ).toEqual(
      expect.arrayContaining([
        "newPassword:auth.passwordUppercase",
        "newPassword:auth.passwordNumber",
        "newPassword:auth.passwordSpecialCharacter",
      ]),
    );
  });

  it("rejects the same password as the current one", () => {
    expect(
      messages({
        currentPassword: "Temp@12345",
        newPassword: "Temp@12345",
        confirmPassword: "Temp@12345",
      }),
    ).toEqual(["newPassword:auth.passwordSameAsCurrent"]);
  });

  it("rejects a confirmation that does not match", () => {
    expect(
      messages({
        currentPassword: "Temp@12345",
        newPassword: "MyNew@Pass2026",
        confirmPassword: "MyNew@Pass2027",
      }),
    ).toEqual(["confirmPassword:auth.passwordsDoNotMatch"]);
  });
});
