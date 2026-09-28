import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Select,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

/*
 * Radix Select items can't use "" → sentinel.
 */
const NONE = "__none__";

/*
 * ==========================================
 * DEFAULT BRANCH FIELD (optional)
 * ==========================================
 *
 * "" = no default branch (sent as null on
 * edit, left out on create). A saved branch
 * that is no longer available still shows,
 * so opening the form never changes it.
 */
export function DefaultBranchField({
  value,
  onChange,
  error,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const {
    branches,
  } =
    useBranchContext();

  const known =
    !value ||
    branches.some(
      (branch) =>
        branch.id === value,
    );

  const label =
    t("form.defaultBranch");

  return (
    <FormField
      id="user-default-branch"
      label={`${label} (${t("form.optional")})`}
      error={error}
    >
      <Select
        aria-label={label}
        dir={i18n.dir()}
        disabled={disabled}
        value={value || NONE}
        onValueChange={(next) =>
          onChange(
            next === NONE
              ? ""
              : next,
          )
        }
        options={[
          {
            value: NONE,
            label: t(
              "form.noDefaultBranch",
            ),
          },
          ...branches.map(
            (branch) => ({
              value: branch.id,
              label: `${branch.name} · ${branch.code}`,
            }),
          ),
          ...(known
            ? []
            : [
                {
                  value,
                  label: t(
                    "profile.general.unknownBranch",
                  ),
                },
              ]),
        ]}
      />
    </FormField>
  );
}
