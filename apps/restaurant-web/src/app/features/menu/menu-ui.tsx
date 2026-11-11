import {
  useMemo,
  type ReactNode,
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
  Checkbox,
  FormField,
  IconButton,
  Input,
  Select,
  Textarea,
  WeekdayPicker,
} from "@onsetway/ui";

import {
  BARCODE_TYPES,
  type BarcodeType,
  type BarcodeValues,
} from "./items/items";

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
 * A titled card on the item pages.
 */
export function Section({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="type-body font-semibold text-fg">{title}</h2>
          {description && <p className="type-caption text-fg-secondary">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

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
              <Textarea
                id={fieldId}
                lang={code}
                dir={language?.direction ?? "ltr"}
                rows={3}
                maxLength={max}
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
  emptyText,
  onChange,
}: {
  rows: readonly ScheduleRow[];
  disabled?: boolean;
  emptyText?: string;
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
      {rows.length === 0 && <p className="type-body-sm text-fg-secondary">{emptyText ?? t("shared.alwaysOn")}</p>}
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

let barcodeSeq = 0;

/*
 * Barcodes on an item or a combo. A saved one
 * can't be edited, only removed (`removedId`
 * goes to the server on save).
 */
export function BarcodesSection({
  rows,
  error,
  onChange,
}: {
  rows: readonly BarcodeValues[];
  error?: string;
  onChange: (rows: BarcodeValues[], removedId?: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  return (
    <Section
      title={t("items.sections.barcodes")}
      aside={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            barcodeSeq += 1;
            onChange([...rows, { key: `barcode-new-${barcodeSeq}`, barcode: "", type: "other", isPrimary: rows.length === 0, saved: false }]);
          }}
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("items.addBarcode")}
        </Button>
      }
    >
      {rows.length === 0 && <p className="type-body-sm text-fg-secondary">{t("items.noBarcodes")}</p>}
      {rows.map((row) => {
        const patch = (change: Partial<BarcodeValues>) => onChange(rows.map((other) => (other.key === row.key ? { ...other, ...change } : other)));

        return (
          <div
            key={row.key}
            className="flex flex-wrap items-end gap-3"
          >
            <FormField
              id={row.key}
              label={t("items.barcode")}
              className="min-w-40 flex-1 gap-1"
            >
              <Input
                id={row.key}
                dir="ltr"
                maxLength={60}
                disabled={row.saved}
                value={row.barcode}
                onChange={(event) => patch({ barcode: event.target.value })}
              />
            </FormField>
            <FormField
              id={`${row.key}-type`}
              label={t("items.barcodeType")}
              className="w-32 gap-1"
            >
              <Select
                aria-label={t("items.barcodeType")}
                dir={i18n.dir()}
                value={row.type}
                disabled={row.saved}
                onValueChange={(type) => patch({ type: type as BarcodeType })}
                options={BARCODE_TYPES.map((type) => ({ value: type, label: t(`items.barcodeTypes.${type}`) }))}
              />
            </FormField>
            <label className="flex items-center gap-2 pb-2 type-body-sm text-fg">
              <Checkbox
                checked={row.isPrimary}
                disabled={row.saved}
                onCheckedChange={(checked) => onChange(rows.map((other) => ({ ...other, isPrimary: other.key === row.key ? checked === true : checked === true ? false : other.isPrimary })))}
              />
              {t("items.primaryBarcode")}
            </label>
            <IconButton
              type="button"
              variant="ghost"
              aria-label={t("items.removeBarcode")}
              icon={<Trash2 />}
              onClick={() => onChange(rows.filter((other) => other.key !== row.key), row.saved ? row.id : undefined)}
            />
          </div>
        );
      })}
      {error && <p className="type-caption text-danger">{error}</p>}
    </Section>
  );
}
