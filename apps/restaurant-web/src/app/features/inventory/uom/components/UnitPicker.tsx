import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  type ComboboxOption,
} from "@onsetway/ui";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import type {
  Unit,
} from "../uom.types";

/*
 * ==========================================
 * UNIT PICKER
 * ==========================================
 *
 * Active units from GET /units-of-measure/
 * units?is_active=true (UOM §21), listed
 * under their category (Weight, Volume…)
 * with the symbol as a second line.
 * Search matches the name, symbol or
 * category.
 */
export function UnitPicker({
  id,
  value,
  onChange,
  onBlur,
  isInvalid,
  placeholder,
  include = () => true,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (unitId: string) => void;
  onBlur?: () => void;
  isInvalid?: boolean;
  placeholder: string;

  /*
   * Extra filter (e.g. weight units only,
   * not already linked).
   */
  include?: (unit: Unit) => boolean;

  disabled?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  /*
   * A short list: rebuilt each render so the
   * caller's filter is always current.
   */
  const options: ComboboxOption[] =
        lookups.units
          .filter(
            (unit) =>
              unit.isActive &&
              include(unit),
          )
          .map((unit) => {
            const label =
              lookups.unitOf(unit.id);

            const group =
              lookups.categoryName(
                unit.categoryId,
              ) ||
              t("picker.otherGroup");

            return {
              value: unit.id,
              label:
                label?.name ??
                unit.name,
              description:
                label?.short ??
                unit.symbol ??
                "",
              group,
              keywords: [
                unit.name,
                unit.symbol ?? "",
                group,
              ],
            };
          })
          .sort(
            (a, b) =>
              (a.group ?? "").localeCompare(
                b.group ?? "",
                lookups.locale,
              ) ||
              a.label.localeCompare(
                b.label,
                lookups.locale,
              ),
          );

  return (
    <Combobox
      id={id}
      options={options}
      value={value}
      onValueChange={onChange}
      onBlur={onBlur}
      isInvalid={isInvalid}
      disabled={disabled}
      placeholder={placeholder}
      emptyLabel={t("picker.noMatches")}
    />
  );
}
