import {
  useCallback,
  useContext,
} from "react";

import {
  TriangleAlert,
} from "lucide-react";

import {
  countryName,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  isLegacyPhone,
  PhoneInput,
} from "@onsetway/ui";

import {
  BranchContext,
} from "../branch/branch-context";

/*
 * ==========================================
 * PHONE FIELD (after-test contract §B)
 * ==========================================
 *
 * Country code + number, typed for people;
 * the rule is phoneSchema (./phone).
 */
/*
 * The restaurant's country: the chosen
 * branch's, else the first one's, else
 * Jordan.
 */
function useDefaultCountry(): string {
  const branchContext =
    useContext(BranchContext);

  const branches =
    branchContext?.branches ?? [];

  const selected =
    branches.find(
      (branch) =>
        branch.id ===
        branchContext?.selectedBranchId,
    );

  return (
    selected?.countryCode ||
    branches.find((branch) => branch.isHeadOffice)?.countryCode ||
    branches[0]?.countryCode ||
    "JO"
  );
}

export function PhoneField({
  id,
  value,
  onChange,
  onBlur,
  isInvalid,
  describedBy,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  isInvalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  const country =
    useDefaultCountry();

  const nameOf =
    useCallback(
      (code: string) =>
        countryName(code, i18n.resolvedLanguage ?? "en"),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [i18n.resolvedLanguage],
    );

  return (
    <div className="space-y-1.5">
      <PhoneInput
        id={id}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        defaultCountry={country}
        countryName={nameOf}
        countryAriaLabel={t("phone.country")}
        countryEmptyLabel={t("phone.noCountry")}
        placeholder={t("phone.placeholder")}
        isInvalid={isInvalid}
        aria-describedby={describedBy}
        disabled={disabled}
      />

      {isLegacyPhone(value) && (
        <p className="flex items-center gap-1.5 type-caption text-warning">
          <TriangleAlert
            aria-hidden="true"
            className="size-3.5 shrink-0"
          />
          {t("phone.legacy")}
        </p>
      )}
    </div>
  );
}
