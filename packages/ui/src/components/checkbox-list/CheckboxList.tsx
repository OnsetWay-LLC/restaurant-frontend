import {
  useId,
  type ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

import {
  Checkbox,
} from "../checkbox";

/*
 * ==========================================
 * CHECKBOX LIST
 * ==========================================
 *
 * Pick several items, with an optional
 * "Select all" row (checked / partly checked /
 * unchecked). E.g. choosing branches:
 *
 *  [■] Select all (2 of 3)
 *  [✓] Head Office      H0001
 *  [✓] Abdoun           AB01
 *  [ ] Sweifieh         SW01
 */
export interface CheckboxListOption {
  value: string;
  label: ReactNode;
  /*
   * Secondary text on the end side.
   */
  hint?: ReactNode;
  disabled?: boolean;
}

export interface CheckboxListProps {
  options: CheckboxListOption[];

  value: string[];

  onValueChange: (value: string[]) => void;

  /*
   * Label of the "Select all" row; omit to
   * hide it.
   */
  selectAllLabel?: ReactNode;

  "aria-label": string;

  isInvalid?: boolean;

  className?: string;
}

export function CheckboxList({
  options,
  value,
  onValueChange,
  selectAllLabel,
  isInvalid = false,
  className,
  "aria-label": ariaLabel,
}: CheckboxListProps) {
  const baseId = useId();

  const enabled = options.filter((option) => !option.disabled);

  const selectedCount = enabled.filter((option) => value.includes(option.value)).length;

  const allState: boolean | "indeterminate" =
    selectedCount === 0
      ? false
      : selectedCount === enabled.length
        ? true
        : "indeterminate";

  function toggle(optionValue: string, checked: boolean) {
    onValueChange(
      checked
        ? [...value, optionValue]
        : value.filter((item) => item !== optionValue),
    );
  }

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      aria-invalid={isInvalid || undefined}
      className={cn(
        "divide-y divide-border overflow-hidden rounded-card border bg-surface",
        isInvalid ? "border-danger/60" : "border-border",
        className,
      )}
    >
      {selectAllLabel && enabled.length > 1 && (
        <label
          htmlFor={`${baseId}-all`}
          className="flex cursor-pointer items-center gap-3 bg-surface-muted/60 px-4 py-2.5"
        >
          <Checkbox
            id={`${baseId}-all`}
            checked={allState}
            onCheckedChange={(checked) =>
              onValueChange(
                checked === true ? enabled.map((option) => option.value) : [],
              )
            }
          />

          <span className="flex-1 type-body-sm font-medium text-fg">{selectAllLabel}</span>

          <span className="type-caption text-fg-muted">
            {selectedCount}/{enabled.length}
          </span>
        </label>
      )}

      {options.map((option, index) => {
        const id = `${baseId}-${index}`;

        return (
          <label
            key={option.value}
            htmlFor={id}
            className={cn(
              "flex items-center gap-3 px-4 py-2.5",
              option.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-surface-muted/40",
            )}
          >
            <Checkbox
              id={id}
              disabled={option.disabled}
              checked={value.includes(option.value)}
              onCheckedChange={(checked) => toggle(option.value, checked === true)}
            />

            <span className="min-w-0 flex-1 truncate type-body-sm text-fg">{option.label}</span>

            {option.hint && (
              <span dir="ltr" className="shrink-0 type-caption text-fg-muted">
                {option.hint}
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}
