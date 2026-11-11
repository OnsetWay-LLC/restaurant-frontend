import {
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileCog,
  ListChecks,
  Pencil,
  Play,
  Plus,
  Power,
  Trash2,
} from "lucide-react";

import {
  QueryErrorState,
  describePermission,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  EmptyState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Spinner,
  Switch,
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
  FormSheet,
} from "../../../templates/FormSheet";

import {
  createIdempotencyKey,
} from "../../../lib/idempotency";

import {
  usePermissionCatalog,
} from "../../security/users/users.queries";

import {
  cellText,
  isNumericColumn,
  localText,
  offeredFormats,
  type FileFormat,
} from "./centre-logic";

import {
  downloadReport,
  printTable,
  useExportCatalog,
  useOutputSettings,
} from "./centre.api";

import {
  BranchSelect,
  DownloadBar,
  OrientationSelect,
  PrintButton,
  ToneBadge,
} from "./centre-ui";

import {
  COLUMN_TYPES,
  CUSTOM_PERMISSION,
  FILTER_TYPES,
  SOURCE_KINDS,
  csvTable,
  customBody,
  customCode,
  customProblems,
  customValues,
  emptyColumn,
  emptyFilter,
  hasCustomProblems,
  isActive,
  readValidation,
  runFields,
  runParams,
  runProblems,
  sourceKindOf,
  unusedFields,
  viewForPrint,
  viewTable,
  type ColumnType,
  type CustomReport,
  type CustomValues,
  type FilterType,
  type RunField,
  type SortDir,
  type SourceKind,
  type Validation,
  type ViewTable,
} from "./custom-report-logic";

import {
  previewCustom,
  useCustomReport,
  useCustomReports,
  useSaveCustom,
  useToggleCustom,
  useValidateCustom,
} from "./custom-report.api";

import {
  buildPrintBody,
  printFilters,
  type PrintOrientation,
} from "./print-logic";

/*
 * ==========================================
 * CUSTOM REPORTS — /reports/custom (N3_EXPORTS §2)
 * ==========================================
 *
 * Define a report without code: its source
 * (a system export or a reporting view), the
 * columns, the filters, the date / branch
 * columns and who may run it. Saved reports are
 * switched on to appear in the catalogue in
 * every format; there is no delete — a report
 * is switched off.
 *
 * Run: the filters, "Show" (the report's CSV
 * read for the screen), sort + group on screen,
 * download (pdf / xlsx / docx / csv) and a
 * direct print of the table as shown.
 */
const NONE = "__none__";

const EXPORT_FORMATS: readonly FileFormat[] = ["pdf", "xlsx", "docx", "csv"];

const randomTail = () => Math.random().toString(36).slice(2, 8);

function Section({ title, hint, aside, children }: { title: string; hint?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-card border border-border p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="type-body-sm font-semibold text-fg">{title}</h3>
          {hint && <p className="type-caption text-fg-secondary">{hint}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function PermissionPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const { t } = useTranslation("restaurant/reports");
  const catalog = usePermissionCatalog(true);
  const options = useMemo(() => (catalog.data ?? []).map((item) => ({ value: item.code, label: describePermission(item.code) })), [catalog.data]);

  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <Combobox
          id="custom-permission"
          aria-label={t("custom.permission")}
          value={value}
          selectedLabel={value ? describePermission(value) : undefined}
          placeholder={t("custom.permissionDefault")}
          emptyLabel={t("custom.noPermissions")}
          isLoading={catalog.isPending}
          onValueChange={onChange}
          options={options}
        />
      </div>
      {value && <Button variant="ghost" size="sm" onClick={() => onChange("")}>{t("custom.clear")}</Button>}
    </div>
  );
}

/*
 * ---------- the builder ----------
 */
function BuilderForm({ report, onClose }: { report: CustomReport | null; onClose: () => void }) {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const save = useSaveCustom();
  const validate = useValidateCustom();
  const exports = useExportCatalog();
  const [values, setValues] = useState<CustomValues>(() => customValues(report));
  const [initial] = useState(() => JSON.stringify(customValues(report)));
  const [tail] = useState(randomTail);
  const [key, setKey] = useState(createIdempotencyKey);
  const [tried, setTried] = useState(false);
  const [check, setCheck] = useState<Validation | null>(null);
  const problems = customProblems(values);
  const set = (patch: Partial<CustomValues>) => setValues((before) => ({ ...before, ...patch }));
  const err = (field: keyof typeof problems) => {
    const problem = problems[field];

    return tried && typeof problem === "string" ? t(`custom.errors.${problem}`) : undefined;
  };
  const code = report?.code ?? customCode(values.title, tail);
  const exportOptions = (exports.data ?? []).map((item) => ({ value: item.key, label: localText(item.title, item.title_ar, language) || t("custom.untitledSource") }));
  const suggestions = check ? unusedFields(check.fields, values.columns) : [];
  const columnLabel = (index: number) => {
    const column = values.columns[index];

    return localText(column?.label, column?.labelAr, language) || column?.key || "";
  };
  const setColumn = (index: number, patch: Partial<CustomValues["columns"][number]>) => set({ columns: values.columns.map((column, at) => (at === index ? { ...column, ...patch } : column)) });
  const setFilter = (index: number, patch: Partial<CustomValues["filters"][number]>) => set({ filters: values.filters.map((filter, at) => (at === index ? { ...filter, ...patch } : filter)) });
  const move = (index: number, by: -1 | 1) => {
    const next = [...values.columns];
    const target = index + by;

    if (target < 0 || target >= next.length) return;

    [next[index], next[target]] = [next[target] as (typeof next)[number], next[index] as (typeof next)[number]];
    set({ columns: next });
  };
  const removeColumn = (index: number) => {
    const removed = values.columns[index]?.key.trim();

    set({
      columns: values.columns.filter((_, at) => at !== index),
      dateColumn: values.dateColumn === removed ? "" : values.dateColumn,
      branchColumn: values.branchColumn === removed ? "" : values.branchColumn,
    });
  };

  const runCheck = async () => {
    setCheck(null);

    try {
      setCheck(readValidation(await validate.mutateAsync(customBody(values, code)), language));
    } catch (failure) {
      showError(failure);
    }
  };

  const columnOptions = values.columns
    .map((column, index) => ({ value: column.key.trim(), label: columnLabel(index) }))
    .filter((option) => option.value);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={report ? t("custom.editTitle") : t("custom.newTitle")}
      description={t("custom.builderHint")}
      submitLabel={t("custom.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== initial}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (hasCustomProblems(problems)) return;

        try {
          await save.mutateAsync({ id: report?.id, body: customBody(values, code), key });
          toast.success(t(report ? "custom.saved" : "custom.created"));
          onClose();
        } catch (failure) {
          // a real answer: the next attempt is a new operation
          setKey(createIdempotencyKey());
          showError(failure);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="custom-title" label={t("custom.titleEn")} required error={err("title")}>
          <Input id="custom-title" maxLength={150} value={values.title} isInvalid={Boolean(err("title"))} onChange={(event) => set({ title: event.target.value })} />
        </FormField>
        <FormField id="custom-title-ar" label={t("custom.titleAr")} error={err("titleAr")}>
          <Input id="custom-title-ar" dir="rtl" maxLength={150} value={values.titleAr} onChange={(event) => set({ titleAr: event.target.value })} />
        </FormField>
      </div>

      <Section
        title={t("custom.source")}
        hint={t("custom.sourceHint")}
        aside={
          <Button size="sm" variant="outline" disabled={validate.isPending} aria-busy={validate.isPending || undefined} onClick={() => void runCheck()}>
            <ListChecks aria-hidden="true" className="size-4" />
            {validate.isPending ? t("custom.checking") : t("custom.check")}
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="custom-source-kind" label={t("custom.sourceKind")}>
            <Select
              aria-label={t("custom.sourceKind")}
              dir={i18n.dir()}
              value={values.sourceKind}
              onValueChange={(next) => set({ sourceKind: next as SourceKind })}
              options={SOURCE_KINDS.map((kind) => ({ value: kind, label: t(`custom.sourceKinds.${kind}`) }))}
            />
          </FormField>
          {values.sourceKind === "export" ? (
            <FormField id="custom-source" label={t("custom.exportSource")} required error={err("source")}>
              <Combobox
                id="custom-source"
                aria-label={t("custom.exportSource")}
                value={values.exportKey}
                placeholder={t("custom.chooseSource")}
                emptyLabel={t("custom.noSources")}
                isLoading={exports.isPending}
                isInvalid={Boolean(err("source"))}
                onValueChange={(next) => set({ exportKey: next })}
                options={exportOptions}
              />
            </FormField>
          ) : (
            <FormField id="custom-view" label={t("custom.viewName")} description={t("custom.viewHint")} required error={err("source")}>
              <Input id="custom-view" dir="ltr" spellCheck={false} placeholder="rpt_v_" value={values.viewName} isInvalid={Boolean(err("source"))} onChange={(event) => set({ viewName: event.target.value.trim().toLowerCase() })} />
            </FormField>
          )}
        </div>
        {check && (
          <div className="space-y-2" aria-live="polite">
            <InfoBanner
              tone={check.ok ? "success" : "danger"}
              title={t(check.ok ? "custom.checkOk" : "custom.checkFailed")}
              description={check.messages.length ? <ul className="list-disc space-y-1 ps-5">{check.messages.map((message, index) => <li key={index}><bdi>{message}</bdi></li>)}</ul> : undefined}
            />
            {suggestions.length > 0 && (
              <div className="space-y-1">
                <p className="type-caption text-fg-secondary">{t("custom.suggestions")}</p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((field) => (
                    <Button key={field.key} size="sm" variant="outline" onClick={() => set({ columns: [...values.columns, emptyColumn(field.key, field.type)] })}>
                      <Plus aria-hidden="true" className="size-3.5" />
                      <bdi dir="ltr">{field.key}</bdi>
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Section>

      <Section
        title={t("custom.columns")}
        hint={t("custom.columnsHint")}
        aside={
          <Button size="sm" variant="outline" onClick={() => set({ columns: [...values.columns, emptyColumn()] })}>
            <Plus aria-hidden="true" className="size-4" />
            {t("custom.addColumn")}
          </Button>
        }
      >
        {tried && problems.columns && <p className="type-caption text-danger">{t(`custom.errors.${problems.columns}`)}</p>}
        {values.columns.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("custom.noColumns")}</p>
        ) : (
          <ol className="space-y-3">
            {values.columns.map((column, index) => {
              const rowProblem = tried ? problems.columnRows?.[index] : undefined;

              return (
                <li key={index} className="space-y-2 rounded-control border border-border p-3">
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_9rem]">
                    <FormField id={`custom-col-key-${index}`} label={t("custom.field")} required error={rowProblem === "key" || rowProblem === "keyDuplicate" ? t(`custom.errors.${rowProblem}`) : undefined}>
                      <Input id={`custom-col-key-${index}`} dir="ltr" spellCheck={false} value={column.key} onChange={(event) => setColumn(index, { key: event.target.value.trim() })} />
                    </FormField>
                    <FormField id={`custom-col-label-${index}`} label={t("custom.labelEn")} error={rowProblem === "label" ? t("custom.errors.label") : undefined}>
                      <Input id={`custom-col-label-${index}`} value={column.label} onChange={(event) => setColumn(index, { label: event.target.value })} />
                    </FormField>
                    <FormField id={`custom-col-label-ar-${index}`} label={t("custom.labelAr")}>
                      <Input id={`custom-col-label-ar-${index}`} dir="rtl" value={column.labelAr} onChange={(event) => setColumn(index, { labelAr: event.target.value })} />
                    </FormField>
                    <FormField id={`custom-col-type-${index}`} label={t("custom.type")}>
                      <Select
                        aria-label={t("custom.type")}
                        dir={i18n.dir()}
                        value={column.type}
                        onValueChange={(next) => setColumn(index, { type: next as ColumnType })}
                        options={COLUMN_TYPES.map((type) => ({ value: type, label: t(`custom.columnTypes.${type}`) }))}
                      />
                    </FormField>
                  </div>
                  <div className="flex justify-end gap-1">
                    <IconButton variant="ghost" aria-label={t("custom.moveUp")} icon={<ArrowUp />} disabled={index === 0} onClick={() => move(index, -1)} />
                    <IconButton variant="ghost" aria-label={t("custom.moveDown")} icon={<ArrowDown />} disabled={index === values.columns.length - 1} onClick={() => move(index, 1)} />
                    <IconButton variant="ghost" aria-label={t("custom.removeColumn")} icon={<Trash2 />} onClick={() => removeColumn(index)} />
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Section>

      <Section
        title={t("custom.filters")}
        hint={t("custom.filtersHint")}
        aside={
          <Button size="sm" variant="outline" onClick={() => set({ filters: [...values.filters, emptyFilter()] })}>
            <Plus aria-hidden="true" className="size-4" />
            {t("custom.addFilter")}
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="custom-date-column" label={t("custom.dateColumn")} description={t("custom.dateColumnHint")} error={err("dateColumn")}>
            <Select
              aria-label={t("custom.dateColumn")}
              dir={i18n.dir()}
              value={values.dateColumn || NONE}
              onValueChange={(next) => set({ dateColumn: next === NONE ? "" : next })}
              options={[{ value: NONE, label: t("custom.none") }, ...columnOptions]}
            />
          </FormField>
          <FormField id="custom-branch-column" label={t("custom.branchColumn")} description={t("custom.branchColumnHint")} error={err("branchColumn")}>
            <Select
              aria-label={t("custom.branchColumn")}
              dir={i18n.dir()}
              value={values.branchColumn || NONE}
              onValueChange={(next) => set({ branchColumn: next === NONE ? "" : next })}
              options={[{ value: NONE, label: t("custom.none") }, ...columnOptions]}
            />
          </FormField>
        </div>
        {values.filters.length > 0 && (
          <ol className="space-y-3">
            {values.filters.map((filter, index) => {
              const rowProblem = tried ? problems.filterRows?.[index] : undefined;

              return (
                <li key={index} className="space-y-2 rounded-control border border-border p-3">
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_9rem]">
                    <FormField id={`custom-filter-name-${index}`} label={t("custom.field")} required error={rowProblem === "name" || rowProblem === "nameDuplicate" ? t(`custom.errors.${rowProblem}`) : undefined}>
                      <Input id={`custom-filter-name-${index}`} dir="ltr" spellCheck={false} value={filter.name} onChange={(event) => setFilter(index, { name: event.target.value.trim() })} />
                    </FormField>
                    <FormField id={`custom-filter-label-${index}`} label={t("custom.labelEn")} error={rowProblem === "label" ? t("custom.errors.label") : undefined}>
                      <Input id={`custom-filter-label-${index}`} value={filter.label} onChange={(event) => setFilter(index, { label: event.target.value })} />
                    </FormField>
                    <FormField id={`custom-filter-label-ar-${index}`} label={t("custom.labelAr")}>
                      <Input id={`custom-filter-label-ar-${index}`} dir="rtl" value={filter.labelAr} onChange={(event) => setFilter(index, { labelAr: event.target.value })} />
                    </FormField>
                    <FormField id={`custom-filter-type-${index}`} label={t("custom.type")}>
                      <Select
                        aria-label={t("custom.type")}
                        dir={i18n.dir()}
                        value={filter.type}
                        onValueChange={(next) => setFilter(index, { type: next as FilterType })}
                        options={FILTER_TYPES.map((type) => ({ value: type, label: t(`custom.filterTypes.${type}`) }))}
                      />
                    </FormField>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 type-body-sm text-fg">
                      <Switch checked={filter.required} onCheckedChange={(checked) => setFilter(index, { required: checked })} />
                      {t("custom.filterRequired")}
                    </label>
                    <IconButton variant="ghost" aria-label={t("custom.removeFilter")} icon={<Trash2 />} onClick={() => set({ filters: values.filters.filter((_, at) => at !== index) })} />
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Section>

      <Section title={t("custom.permission")} hint={t("custom.permissionHint")}>
        <PermissionPicker value={values.permission} onChange={(next) => set({ permission: next })} />
      </Section>
      {!report && <p className="type-caption text-fg-secondary">{t("custom.afterSave")}</p>}
    </FormSheet>
  );
}

function BuilderSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { t } = useTranslation("restaurant/reports");
  const query = useCustomReport(id);

  if (!id) return <BuilderForm report={null} onClose={onClose} />;

  if (query.data) return <BuilderForm report={query.data} onClose={onClose} />;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent title={t("custom.editTitle")} closeLabel={t("centre.close")} size="lg">
        <SheetBody>{query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-64 w-full" />}</SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/*
 * ---------- run + preview ----------
 */
function RunField({ field, value, error, onChange }: { field: RunField; value: string; error?: string; onChange: (value: string) => void }) {
  const { t } = useTranslation("restaurant/reports");
  const id = `custom-run-${field.name}`;

  if (field.type === "branch") return <BranchSelect id={id} label={field.label} value={value} onChange={onChange} />;

  return (
    <FormField id={id} label={field.label} required={field.required} error={error}>
      {field.type === "boolean" ? (
        <Select
          aria-label={field.label}
          dir={i18n.dir()}
          value={value || "any"}
          onValueChange={(next) => onChange(next === "any" ? "" : next)}
          options={[
            { value: "any", label: t("centre.params.any") },
            { value: "true", label: t("custom.yes") },
            { value: "false", label: t("custom.no") },
          ]}
        />
      ) : (
        <Input id={id} type={field.type === "date" ? "date" : field.type === "number" ? "number" : "text"} dir={field.type === "text" ? undefined : "ltr"} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </FormField>
  );
}

function ViewTableView({ view }: { view: ViewTable }) {
  const { t } = useTranslation("restaurant/reports");
  const locale = i18n.resolvedLanguage ?? "en";
  const shown = view.rows.slice(0, 500);

  if (!view.rows.length) return <p className="py-6 text-center type-body-sm text-fg-secondary">{t("centre.table.empty")}</p>;

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-card border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              {view.columns.map((column) => (
                <TableHead key={column.key} className={isNumericColumn(column.type) ? "text-end" : undefined}>{column.label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((row, index) => (
              <TableRow key={index} className={row.kind === "subtotal" ? "bg-surface-muted font-semibold" : undefined}>
                {view.columns.map((column) => (
                  <TableCell key={column.key} className={isNumericColumn(column.type) ? "text-end tabular-nums" : undefined}>
                    <bdi>{cellText(row.values[column.key], column.type, locale)}</bdi>
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {view.totals && (
              <TableRow className="bg-surface-muted font-semibold">
                {view.columns.map((column, index) => (
                  <TableCell key={column.key} className={isNumericColumn(column.type) ? "text-end tabular-nums" : undefined}>
                    {view.totals?.[column.key] === undefined ? (index === 0 ? t("centre.table.total") : "") : <bdi>{cellText(view.totals[column.key], column.type, locale)}</bdi>}
                  </TableCell>
                ))}
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {view.rows.length > shown.length && <p className="type-caption text-warning">{t("centre.table.truncated")}</p>}
    </div>
  );
}

function RunSheet({ summary, enabledFormats, onClose }: { summary: CustomReport; enabledFormats: string[] | undefined; onClose: () => void }) {
  const { t } = useTranslation("restaurant/reports");
  const { branches } = useBranchContext();
  // the list may carry a summary only: run with the full definition
  const detail = useCustomReport(summary.id);
  const report = detail.data ?? summary;
  const language = i18n.resolvedLanguage ?? "en";
  const lang = language.startsWith("ar") ? "ar" : "en";
  const showError = useErrorToast();
  const title = localText(report.title, report.title_ar, language);
  const fields = useMemo(() => runFields(report, language, { from: t("common.from"), to: t("common.to"), branch: t("common.branch") }), [report, language, t]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [table, setTable] = useState<ReturnType<typeof csvTable> | null>(null);
  const [sortKey, setSortKey] = useState("");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [groupKey, setGroupKey] = useState("");
  const [orientation, setOrientation] = useState<PrintOrientation>("portrait");
  const problems = runProblems(fields, values);
  const invalid = problems.missing.length > 0 || problems.range;
  const formats = offeredFormats(EXPORT_FORMATS, enabledFormats);
  const view = useMemo(() => (table ? viewTable(table, { sortKey, sortDir, groupKey }, (group) => t("custom.subtotal", { group: group || "—" }), language) : null), [table, sortKey, sortDir, groupKey, t, language]);
  const columnOptions = (table?.columns ?? []).map((column) => ({ value: column.key, label: column.label }));
  const fail = () => Object.assign(new Error("INVALID_FILTER"), { response: { data: { code: "INVALID_FILTER" } } });

  const show = async () => {
    setTried(true);

    if (invalid) return;

    setBusy(true);
    setTable(null);

    try {
      setTable(csvTable(await previewCustom(report.code, runParams(fields, values), lang), report, language));
    } catch (failure) {
      showError(failure);
    } finally {
      setBusy(false);
    }
  };

  const filtersShown = printFilters(
    fields.map((field) => {
      const value = values[field.name] ?? "";

      if (field.type === "branch") return [field.label, branches.find((branch) => branch.id === value)?.name ?? ""] as const;
      if (field.type === "boolean") return [field.label, value ? t(value === "true" ? "custom.yes" : "custom.no") : ""] as const;

      return [field.label, value] as const;
    }),
  );

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent title={title} closeLabel={t("centre.close")} size="lg">
        <SheetBody className="space-y-5">
          {fields.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((field) => (
                <RunField
                  key={field.name}
                  field={field}
                  value={values[field.name] ?? ""}
                  error={tried && problems.missing.includes(field.name) ? t("centre.params.required") : undefined}
                  onChange={(value) => setValues((before) => ({ ...before, [field.name]: value }))}
                />
              ))}
            </div>
          )}
          {tried && problems.range && <p className="type-caption text-danger">{t("custom.rangeInvalid")}</p>}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Button disabled={busy} aria-busy={busy || undefined} onClick={() => void show()}>
              {busy ? <Spinner size="sm" label={t("custom.running")} /> : <Play aria-hidden="true" className="size-4" />}
              {t("centre.run.show")}
            </Button>
            <div className="flex flex-wrap items-end gap-2">
              <OrientationSelect value={orientation} onChange={setOrientation} />
              <PrintButton
                disabled={!view || busy}
                onPrint={() =>
                  view
                    ? printTable(buildPrintBody({ title, filters: filtersShown, table: viewForPrint(view), totalsLabel: t("centre.table.total"), language, orientation, branchId: values.branch_id || null, reportCode: report.code }))
                    : Promise.reject(fail())
                }
              />
              <DownloadBar
                formats={formats}
                disabled={busy}
                onDownload={async (format) => {
                  setTried(true);

                  if (invalid) throw fail();

                  return downloadReport(report.code, format, runParams(fields, values), lang, orientation);
                }}
              />
            </div>
          </div>
          {table && table.columns.length > 0 && (
            <div className="grid gap-3 rounded-card border border-border p-3 sm:grid-cols-3">
              <FormField id="custom-sort" label={t("custom.sortBy")}>
                <Select aria-label={t("custom.sortBy")} dir={i18n.dir()} value={sortKey || NONE} onValueChange={(next) => setSortKey(next === NONE ? "" : next)} options={[{ value: NONE, label: t("custom.asReturned") }, ...columnOptions]} />
              </FormField>
              <FormField id="custom-sort-dir" label={t("custom.sortDir")}>
                <Select aria-label={t("custom.sortDir")} dir={i18n.dir()} value={sortDir} onValueChange={(next) => setSortDir(next as SortDir)} options={[{ value: "asc", label: t("custom.asc") }, { value: "desc", label: t("custom.desc") }]} />
              </FormField>
              <FormField id="custom-group" label={t("custom.groupBy")}>
                <Select aria-label={t("custom.groupBy")} dir={i18n.dir()} value={groupKey || NONE} onValueChange={(next) => setGroupKey(next === NONE ? "" : next)} options={[{ value: NONE, label: t("custom.noGrouping") }, ...columnOptions]} />
              </FormField>
              <p className="type-caption text-fg-secondary sm:col-span-3">{t("custom.viewHint2")}</p>
            </div>
          )}
          {view && <ViewTableView view={view} />}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/*
 * ---------- the list ----------
 */
export function CustomReportsPage() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const canManage = useCan(CUSTOM_PERMISSION);
  const list = useCustomReports(canManage);
  const exports = useExportCatalog();
  const settings = useOutputSettings();
  const toggle = useToggleCustom();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [running, setRunning] = useState<CustomReport | null>(null);
  const rows = list.data ?? [];
  const sourceName = (source: string) =>
    sourceKindOf(source) === "view" ? t("custom.sourceKinds.view") : localText(exports.data?.find((item) => item.key === source)?.title, exports.data?.find((item) => item.key === source)?.title_ar, language) || t("custom.sourceKinds.export");

  const runToggle = async (row: CustomReport) => {
    const active = !isActive(row);

    try {
      await toggle.mutateAsync({ id: row.id, active });
      toast.success(t(active ? "custom.activated" : "custom.deactivated"));
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("custom.title")}
        description={t("custom.description")}
        actions={
          canManage ? (
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("custom.add")}
            </Button>
          ) : undefined
        }
      />
      {!canManage ? (
        <InfoBanner tone="warning" title={t("custom.noAccess")} />
      ) : list.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : list.isError ? (
        <QueryErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<FileCog aria-hidden="true" className="size-6" />} title={t("custom.empty")} description={t("custom.emptyHint")} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => {
            const active = isActive(row);

            return (
              <li key={row.id} className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="type-body-sm font-semibold text-fg"><bdi>{localText(row.title, row.title_ar, language)}</bdi></p>
                    <p className="type-caption text-fg-secondary"><bdi>{sourceName(row.source)}</bdi></p>
                  </div>
                  <ToneBadge tone={active ? "success" : "neutral"}>{t(active ? "custom.active" : "custom.inactive")}</ToneBadge>
                </div>
                <p className="type-caption text-fg-secondary">{t("custom.counts", { columns: (row.columns ?? []).length.toLocaleString(language), filters: (row.filters ?? []).length.toLocaleString(language) })}</p>
                <div className="mt-auto flex flex-wrap gap-2">
                  {active && (
                    <Button size="sm" onClick={() => setRunning(row)}>
                      <Play aria-hidden="true" className="size-4" />
                      {t("custom.run")}
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setEditing(row.id)}>
                    <Pencil aria-hidden="true" className="size-4" />
                    {t("custom.edit")}
                  </Button>
                  <Button size="sm" variant="outline" disabled={toggle.isPending} onClick={() => void runToggle(row)}>
                    {active ? <Power aria-hidden="true" className="size-4" /> : <CheckCircle2 aria-hidden="true" className="size-4" />}
                    {t(active ? "custom.deactivate" : "custom.activate")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {!running && rows.some((row) => !isActive(row)) && <p className="type-caption text-fg-secondary">{t("custom.inactiveHint")}</p>}
      {editing && <BuilderSheet id={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {running && <RunSheet summary={running} enabledFormats={settings.data?.enabled_formats} onClose={() => setRunning(null)} />}
    </section>
  );
}
