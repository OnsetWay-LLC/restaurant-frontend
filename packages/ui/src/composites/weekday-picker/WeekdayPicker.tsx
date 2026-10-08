import {
  ChoiceChip,
} from "../../components/choice-chip";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * WEEKDAY PICKER
 * ==========================================
 *
 * Pick days of the week (a shift's days, a
 * branch's weekly off). Days are numbers:
 * 0 = Sunday … 6 = Saturday. The week starts
 * on `firstDay` (Saturday in Jordan), and RTL
 * flows naturally because chips are in DOM
 * order.
 *
 * Names come from the screen (any language),
 * indexed by day number.
 */
export interface WeekdayPickerProps {
  value: readonly number[];

  onChange: (days: number[]) => void;

  /*
   * 7 short names, index = day number.
   */
  dayNames: readonly string[];

  firstDay?: number;

  "aria-label": string;

  isInvalid?: boolean;

  disabled?: boolean;

  className?: string;
}

/*
 * [6, 0, 1, …] for a Saturday start.
 */
export function orderedWeekdays(firstDay = 6): number[] {
  return Array.from({ length: 7 }, (_, index) => (firstDay + index) % 7);
}

export function toggleWeekday(value: readonly number[], day: number): number[] {
  return value.includes(day)
    ? value.filter((entry) => entry !== day)
    : [...value, day].sort((a, b) => a - b);
}

export function WeekdayPicker({
  value,
  onChange,
  dayNames,
  firstDay = 6,
  isInvalid = false,
  disabled = false,
  className,
  "aria-label": ariaLabel,
}: WeekdayPickerProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      aria-invalid={isInvalid || undefined}
      className={cn(
        "flex flex-wrap gap-1.5",
        isInvalid && "rounded-input outline outline-1 outline-offset-2 outline-danger",
        className,
      )}
    >
      {orderedWeekdays(firstDay).map((day) => (
        <ChoiceChip
          key={day}
          selected={value.includes(day)}
          aria-pressed={value.includes(day)}
          disabled={disabled}
          onClick={() => onChange(toggleWeekday(value, day))}
        >
          {dayNames[day]}
        </ChoiceChip>
      ))}
    </div>
  );
}
