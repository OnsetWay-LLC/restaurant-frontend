import {
  useState,
  type ReactNode,
} from "react";

import {
  Download,
  Printer,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  cellText,
  isNumericColumn,
  paramInput,
  type CatalogParam,
  type FileFormat,
  type ReportTable,
  type Tone,
} from "./centre-logic";

import type {
  FileResult,
  PrintResult,
} from "./centre.api";

import {
  PRINT_ORIENTATIONS,
  printErrorKind,
  type PrintOrientation,
} from "./print-logic";

/*
 * ==========================================
 * REPORTS CENTRE — SHARED PIECES
 * ==========================================
 */
export function ToneBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Badge variant={tone}>{children}</Badge>;
}

export function Panel({ title, description, aside, children }: { title: ReactNode; description?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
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
 * Any { columns, rows, totals } as a table.
 * Numbers align to the end; ids never shown.
 */
export function ReportTableView({ table, maxRows = 500 }: { table: ReportTable; maxRows?: number }) {
  const { t } = useTranslation("restaurant/reports");
  const locale = i18n.resolvedLanguage ?? "en";
  const rows = table.rows.slice(0, maxRows);

  if (!table.rows.length) return <p className="py-6 text-center type-body-sm text-fg-secondary">{t("centre.table.empty")}</p>;

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-card border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              {table.columns.map((column) => (
                <TableHead key={column.key} className={isNumericColumn(column.type) ? "text-end" : undefined}>{column.label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={index}>
                {table.columns.map((column) => (
                  <TableCell key={column.key} className={isNumericColumn(column.type) ? "text-end tabular-nums" : undefined}>
                    <bdi>{cellText(row[column.key], column.type, locale)}</bdi>
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {table.totals && (
              <TableRow className="bg-surface-muted font-semibold">
                {table.columns.map((column, index) => (
                  <TableCell key={column.key} className={isNumericColumn(column.type) ? "text-end tabular-nums" : undefined}>
                    {index === 0 && table.totals?.[column.key] === undefined ? t("centre.table.total") : <bdi>{table.totals?.[column.key] === undefined ? "" : cellText(table.totals[column.key], column.type, locale)}</bdi>}
                  </TableCell>
                ))}
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {(table.truncated || table.rows.length > maxRows) && <p className="type-caption text-warning">{t("centre.table.truncated")}</p>}
      {table.note && <p className="type-caption text-fg-secondary"><bdi>{table.note}</bdi></p>}
    </div>
  );
}

/*
 * Pick a format, download. Tells the user when
 * the PDF came back as the print-ready copy,
 * and when a file is partial.
 */
export function DownloadBar({ formats, onDownload, disabled }: { formats: readonly FileFormat[]; onDownload: (format: FileFormat) => Promise<FileResult | { headers: Record<string, string>; fallback?: boolean }>; disabled?: boolean }) {
  const { t } = useTranslation("restaurant/reports");
  const showError = useErrorToast();
  const [format, setFormat] = useState<FileFormat | "">(formats[0] ?? "");
  const [busy, setBusy] = useState(false);
  const current = format && formats.includes(format) ? format : (formats[0] ?? "");

  if (!formats.length) return null;

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="w-36">
        <Select
          aria-label={t("centre.download.format")}
          dir={i18n.dir()}
          value={current}
          onValueChange={(value) => setFormat(value as FileFormat)}
          options={formats.map((value) => ({ value, label: t(`centre.formats.${value}`) }))}
        />
      </div>
      <Button
        variant="outline"
        disabled={disabled || busy || !current}
        onClick={() => {
          if (!current) return;

          setBusy(true);
          void onDownload(current)
            .then((result) => {
              if (result.fallback) toast.info(t("centre.download.htmlFallback"));
              if (result.headers["x-export-truncated"] === "true") toast.warning(t("centre.download.truncated"));
              else toast.success(t("centre.download.done"));
            })
            .catch(showError)
            .finally(() => setBusy(false));
        }}
      >
        <Download aria-hidden="true" className="size-4" />
        {t("centre.download.action")}
      </Button>
    </div>
  );
}

/*
 * Direct print (R1 §4): disabled while the page
 * is fetched; a refused print says so plainly.
 */
export function PrintButton({ onPrint, disabled }: { onPrint: () => Promise<PrintResult>; disabled?: boolean }) {
  const { t } = useTranslation("restaurant/reports");
  const showError = useErrorToast();
  const [busy, setBusy] = useState(false);

  return (
    <Button
      variant="outline"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={() => {
        setBusy(true);
        void onPrint()
          .then((result) => {
            if (result === "pdf") toast.info(t("centre.print.pdfOpened"));
          })
          .catch((error: unknown) => {
            const apiError = toApiError(error);
            const kind = printErrorKind(apiError.status, apiError.code);

            if (kind === "forbidden") toast.error(t("centre.print.forbidden"));
            else if (kind === "server") showError(error);
            else toast.error(t("centre.print.failed"));
          })
          .finally(() => setBusy(false));
      }}
    >
      <Printer aria-hidden="true" className="size-4" />
      {busy ? t("centre.print.busy") : t("centre.print.action")}
    </Button>
  );
}

export function OrientationSelect({ value, onChange }: { value: PrintOrientation; onChange: (value: PrintOrientation) => void }) {
  const { t } = useTranslation("restaurant/reports");

  return (
    <div className="w-36">
      <Select
        aria-label={t("centre.download.orientation")}
        dir={i18n.dir()}
        value={value}
        onValueChange={(next) => onChange(next as PrintOrientation)}
        options={PRINT_ORIENTATIONS.map((option) => ({ value: option, label: t(`centre.orientation.${option}`) }))}
      />
    </div>
  );
}

/*
 * Orientation + print, for a table shown on
 * screen.
 */
export function PrintBar({ onPrint, disabled }: { onPrint: (orientation: PrintOrientation) => Promise<PrintResult>; disabled?: boolean }) {
  const [orientation, setOrientation] = useState<PrintOrientation>("portrait");

  return (
    <div className="flex flex-wrap items-end gap-2">
      <OrientationSelect value={orientation} onChange={setOrientation} />
      <PrintButton disabled={disabled} onPrint={() => onPrint(orientation)} />
    </div>
  );
}

export function BranchSelect({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation("restaurant/reports");
  const { branches } = useBranchContext();

  return (
    <FormField id={id} label={label}>
      <Select
        aria-label={label}
        dir={i18n.dir()}
        value={value || "all"}
        onValueChange={(next) => onChange(next === "all" ? "" : next)}
        options={[{ value: "all", label: t("common.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
      />
    </FormField>
  );
}

export function DateInput({ id, label, value, onChange, required }: { id: string; label: string; value: string; onChange: (value: string) => void; required?: boolean }) {
  return (
    <FormField id={id} label={label} required={required}>
      <Input id={id} type="date" dir="ltr" value={value} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

/*
 * One catalogue parameter as a field.
 */
export function ParamField({ param, value, onChange, error }: { param: CatalogParam; value: string; onChange: (value: string) => void; error?: string }) {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const id = `rpt-param-${param.name}`;
  const label = t(`centre.params.${param.name}`, { defaultValue: (language.startsWith("ar") ? param.description_ar : param.description) || param.name });
  const input = paramInput(param);

  if (input === "branch") return <BranchSelect id={id} label={label} value={value} onChange={onChange} />;

  return (
    <FormField id={id} label={label} required={param.required} error={error}>
      {input === "select" || input === "boolean" ? (
        <Select
          aria-label={label}
          dir={i18n.dir()}
          value={value || "any"}
          onValueChange={(next) => onChange(next === "any" ? "" : next)}
          options={[
            { value: "any", label: t("centre.params.any") },
            ...(input === "boolean" ? ["true", "false"] : (param.values ?? [])).map((choice) => ({ value: choice, label: t(`centre.values.${choice}`, { defaultValue: choice }) })),
          ]}
        />
      ) : (
        <Input id={id} type={input === "date" ? "date" : input === "number" ? "number" : "text"} dir={input === "text" ? undefined : "ltr"} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </FormField>
  );
}
