import {
  useTranslation,
  i18n,
} from "@onsetway/i18n";

import {
  FormField,
  Select,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

/*
 * The badges, reject dialog and day range
 * moved to @onsetway/self-service (shared with
 * «My account»); the branch filter needs this
 * app's branch list, so it stays here.
 */
export {
  DayRangeFields,
  DecisionBadge,
  DirectionBadge,
  FlagBadges,
  RejectDialog,
} from "@onsetway/self-service";
export function BranchFilter({
  value,
  onChange,
  allowAll = true,
}: {
  value: string | null;
  onChange: (branchId: string | null) => void;
  allowAll?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const {
    branches,
  } =
    useBranchContext();

  if (branches.length < 2 && allowAll) {
    return null;
  }

  return (
    <FormField
      id="attendance-branch"
      label={t("filters.branch")}
      className="gap-1"
    >
      <Select
        aria-label={t("filters.branch")}
        dir={i18n.dir()}
        value={value ?? "all"}
        onValueChange={(next) =>
          onChange(
            next === "all"
              ? null
              : next,
          )
        }
        options={[
          ...(allowAll
            ? [
                {
                  value: "all",
                  label: t("filters.allBranches"),
                },
              ]
            : []),
          ...branches.map((branch) => ({
            value: branch.id,
            label: branch.name,
          })),
        ]}
      />
    </FormField>
  );
}
