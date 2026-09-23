import {
  CheckCircle2,
  Circle,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  getPasswordRequirementChecks,
} from "../utils";

export interface PasswordRequirementsProps {
  password:
    string;
}

export function PasswordRequirements({
  password,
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

  const requirements = [
    {
      key:
        "minLength",

      passed:
        checks.minLength,

      label:
        tAuth(
          "resetPassword.requirements.minLength",
        ),
    },

    {
      key:
        "uppercase",

      passed:
        checks.uppercase,

      label:
        tAuth(
          "resetPassword.requirements.uppercase",
        ),
    },

    {
      key:
        "lowercase",

      passed:
        checks.lowercase,

      label:
        tAuth(
          "resetPassword.requirements.lowercase",
        ),
    },

    {
      key:
        "number",

      passed:
        checks.number,

      label:
        tAuth(
          "resetPassword.requirements.number",
        ),
    },

    {
      key:
        "specialCharacter",

      passed:
        checks.specialCharacter,

      label:
        tAuth(
          "resetPassword.requirements.specialCharacter",
        ),
    },
  ];

  return (
    <div
      id="reset-password-requirements"
      className="
        rounded-input

        border
        border-border/70

        bg-surface-muted/45

        px-4
        py-3.5

        text-start
      "
    >
      <p
        className="
          mb-3

          type-body-sm
          font-medium

          text-fg-secondary
        "
      >
        {tAuth(
          "resetPassword.requirementsTitle",
        )}
      </p>

      <div
        className="
          flex
          flex-col
          gap-2
        "
      >
        {requirements.map(
          (
            requirement,
          ) => {
            const Icon =
              requirement.passed
                ? CheckCircle2
                : Circle;

            return (
              <div
                key={
                  requirement.key
                }
                className="
                  flex
                  w-full
                  items-center
                  gap-2.5

                  type-caption
                "
              >
                <Icon
                  aria-hidden="true"
                  className={
                    requirement.passed
                      ? `
                          size-4
                          shrink-0
                          text-success
                        `
                      : `
                          size-4
                          shrink-0
                          text-fg-muted
                        `
                  }
                />

                <span
                  className={
                    requirement.passed
                      ? "text-fg-secondary"
                      : "text-fg-muted"
                  }
                >
                  {
                    requirement
                      .label
                  }
                </span>
              </div>
            );
          },
        )}
      </div>
    </div>
  );
}