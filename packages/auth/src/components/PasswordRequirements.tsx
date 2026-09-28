import {
  useTranslation,
} from "@onsetway/i18n";

import {
  RequirementChecklist,
} from "@onsetway/ui";

import {
  getPasswordRequirementChecks,
} from "../utils";

export interface PasswordRequirementsProps {
  password:
    string;

  /*
   * For the field's aria-describedby.
   */
  id?:
    string;
}

/*
 * ==========================================
 * PASSWORD REQUIREMENTS
 * ==========================================
 *
 * The password policy (FR-SEC-007) as a live
 * checklist. Used by reset password, change
 * password and "add user".
 */
export function PasswordRequirements({
  password,
  id = "reset-password-requirements",
}: PasswordRequirementsProps) {
  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  const checks =
    getPasswordRequirementChecks(
      password,
    );

  return (
    <RequirementChecklist
      id={id}
      title={tAuth(
        "resetPassword.requirementsTitle",
      )}
      items={[
        {
          key: "minLength",
          passed: checks.minLength,
          label: tAuth(
            "resetPassword.requirements.minLength",
          ),
        },
        {
          key: "uppercase",
          passed: checks.uppercase,
          label: tAuth(
            "resetPassword.requirements.uppercase",
          ),
        },
        {
          key: "lowercase",
          passed: checks.lowercase,
          label: tAuth(
            "resetPassword.requirements.lowercase",
          ),
        },
        {
          key: "number",
          passed: checks.number,
          label: tAuth(
            "resetPassword.requirements.number",
          ),
        },
        {
          key: "specialCharacter",
          passed: checks.specialCharacter,
          label: tAuth(
            "resetPassword.requirements.specialCharacter",
          ),
        },
      ]}
    />
  );
}
