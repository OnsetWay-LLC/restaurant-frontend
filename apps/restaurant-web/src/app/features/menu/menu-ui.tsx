import {
  useMemo,
} from "react";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  i18n,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  Input,
  WeekdayPicker,
} from "@onsetway/ui";

import {
  newScheduleRow,
  type Names,
  type ScheduleRow,
} from "./menu-common";

/*
 * ==========================================
 * MENU — SHARED PIECES
 * ==========================================
 */
/*
 * One field per menu language; the first is
 * required.
 */
export function NamesFields({
  id,
  label,
  value,
  languages,
  max,
  error,
  multiline = false,
  optional = false,
  onChange,
}: {
  id: string;
  label: string;
  value: Names;
  languages: readonly string[];
  max: number;
  error?: string;
  multiline?: boolean;
  optional?: boolean;
  onChange: (next: Names) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {languages.map((code, index) => {
        const language = SUPPORTED_LANGUAGES.find((entry) => entry.code === code);
        const fieldId = `${id}-${code}`;

        return (
          <FormField
            key={code}
            id={fieldId}
            label={`${label} (${language?.nativeName ?? code})`}
            required={!optional && index === 0}
            error={index === 0 ? error : undefined}
          >
            {multiline ? (
              <textarea
                id={fieldId}
                lang={code}
                dir={language?.direction ?? "ltr"}
                rows={3}
                maxLength={max}
                className="w-full rounded-control border border-border bg-surface px-3 py-2 type-body-sm text-fg"
                value={value[code] ?? ""}
                onChange={(event) => onChange({ ...value, [code]: event.target.value })}
              />
            ) : (
              <Input
                id={fieldId}
                lang={code}
                dir={language?.direction ?? "ltr"}
                maxLength={max}
                isInvalid={index === 0 && Boolean(error)}
                value={value[code] ?? ""}
                onChange={(event) => onChange({ ...value, [code]: event.target.value })}
              />
            )}
          </FormField>
        );
      })}
    </div>
  );
}

function useDayNames(): string[] {
  const locale =
    i18n.resolvedLanguage ?? "en";

  return useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });

    // 2026-03-01 is a Sunday: day_of_week 0
    return Array.from({ length: 7 }, (_, day) => format.format(new Date(Date.UTC(2026, 2, 1 + day))));
  }, [locale]);
}

/*
 * Days and hours of sale. No rows = always.
 */
export function ScheduleEditor({
  rows,
  disabled = false,
  onChange,
}: {
  rows: readonly ScheduleRow[];
  disabled?: boolean;
  onChange: (rows: ScheduleRow[]) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const dayNames =
    useDayNames();

  const patch =
    (key: string, change: Partial<ScheduleRow>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...change } : row)));

  return (
    <div className="space-y-3">
      {rows.length === 0 && <p className="type-body-sm text-fg-secondary">{t("shared.alwaysOn")}</p>}
      {rows.map((row) => (
        <div
          key={row.key}
          className="space-y-3 rounded-card border border-border p-3"
        >
          <WeekdayPicker
            aria-label={t("shared.days")}
            value={row.days}
            dayNames={dayNames}
            disabled={disabled}
            onChange={(days) => patch(row.key, { days })}
          />
          <div className="flex flex-wrap items-end gap-3">
            <FormField
              id={`${row.key}-start`}
              label={t("shared.from")}
              className="gap-1"
            >
              <Input
                id={`${row.key}-start`}
                type="time"
                dir="ltr"
                disabled={disabled}
                value={row.start}
                onChange={(event) => patch(row.key, { start: event.target.value })}
              />
            </FormField>
            <FormField
              id={`${row.key}-end`}
              label={t("shared.to")}
              className="gap-1"
            >
              <Input
                id={`${row.key}-end`}
                type="time"
                dir="ltr"
                disabled={disabled}
                value={row.end}
                onChange={(event) => patch(row.key, { end: event.target.value })}
              />
            </FormField>
            {!disabled && (
              <IconButton
                type="button"
                variant="ghost"
                aria-label={t("shared.removeTime")}
                icon={<Trash2 />}
                onClick={() => onChange(rows.filter((other) => other.key !== row.key))}
              />
            )}
          </div>
          {row.end <= row.start && <p className="type-caption text-fg-secondary">{t("shared.pastMidnight")}</p>}
        </div>
      ))}
      {!disabled && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...rows, newScheduleRow()])}
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("shared.addTime")}
        </Button>
      )}
    </div>
  );
}
