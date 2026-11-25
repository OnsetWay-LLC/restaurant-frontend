import {
  useState,
} from "react";

import {
  CircleAlert,
  DatabaseZap,
  Download,
  FileSpreadsheet,
  Info,
  Plus,
  TriangleAlert,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  KNOWN_SERVER_CODES,
  mapServerError,
  QueryErrorState,
  useErrorToast,
  type FormAlert,
} from "@onsetway/app-kit";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  Collapsible,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  Meter,
  PageHeader,
  Pagination,
  SectionCard,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  StatusBadge,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useBranchList,
} from "../../organization/branches/branches.queries";

import {
  formatBytes,
} from "../backup/backup-logic";

import {
  activeJob,
  BRANCH_EXPORT,
  emptyExportForm,
  EXPORT_FORMATS,
  EXPORT_PHASES,
  EXPORT_STATUSES,
  exportBody,
  exportProblems,
  formatCount,
  isActive,
  listOf,
  LOAD_COMMANDS,
  manifestTables,
  plainText,
  NOTE_MAX,
  progressPercent,
  statusTone,
  toggleFormat,
  type BranchExportJob,
  type ExportFile,
  type ExportFormValues,
} from "./branch-export-logic";

import {
  downloadBranchExport,
  useBranchExport,
  useBranchExports,
  useStartBranchExport,
} from "./branch-export.queries";

/*
 * ==========================================
 * BRANCH EXPORT — /settings/branch-export (X1)
 * ==========================================
 *
 * Head office only (sys.branch_export.run at
 * tenant scope): start an export of one
 * branch, follow its progress, download the
 * files and read how a database admin loads
 * them. One job at a time — 409
 * BRANCH_EXPORT_BUSY shows the running one.
 * The files are never uploaded back through
 * the import screen (X1 §5).
 */
const PAGE_SIZE = 20;

const ALL = "all";

type Field = "branch" | "formats" | "dateFrom" | "dateTo" | "note";

function useBranchOptions() {
  const { t } = useTranslation("restaurant/settings");
  const admin = useBranchList("all");
  const { branches } = useBranchContext();

  /*
   * The admin list also has inactive branches
   * (the usual reason to export one); without
   * it, the branches this user can open.
   */
  if (admin.isSuccess) {
    return admin.data.map((branch) => ({
      value: branch.id,
      label: branch.status === "active" ? branch.name : t("branchExport.form.inactiveBranch", { name: branch.name }),
    }));
  }

  return branches.map((branch) => ({ value: branch.id, label: branch.name }));
}

function StartSheet({
  onClose,
  onBusy,
  onStarted,
}: {
  onClose: () => void;
  onBusy: () => void;
  onStarted: (job: BranchExportJob) => void;
}) {
  const { t } = useTranslation("restaurant/settings");
  const { t: tErrors } = useTranslation("errors");
  const start = useStartBranchExport();
  const idempotency = useIdempotencyKey();
  const options = useBranchOptions();
  const [values, setValues] = useState<ExportFormValues>(() => emptyExportForm());
  const [tried, setTried] = useState(false);
  const [alert, setAlert] = useState<FormAlert | null>(null);
  const [serverField, setServerField] = useState<Partial<Record<Field, string>>>({});
  const problems = exportProblems(values);
  const set = (patch: Partial<ExportFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setServerField({});
  };
  const errorOf = (field: Field) => serverField[field] ?? (tried && problems[field] ? t(`branchExport.form.errors.${problems[field]}`, { max: NOTE_MAX }) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("branchExport.form.title")}
      description={t("branchExport.form.hint")}
      submitLabel={t("branchExport.form.submit")}
      isSubmitting={start.isPending}
      isDirty={Boolean(values.branchId || values.note || values.dateFrom || values.dateTo)}
      alert={alert}
      size="md"
      onSubmit={async () => {
        setTried(true);
        setAlert(null);

        if (Object.keys(problems).length) return;

        try {
          const job = await start.mutateAsync({ body: exportBody(values), key: idempotency.key });

          toast.success(t("branchExport.form.started"));
          onStarted(job);
        } catch (error) {
          idempotency.renewAfter(error);

          if (toApiError(error).code === "BRANCH_EXPORT_BUSY") {
            toast.error(tErrors("server.BRANCH_EXPORT_BUSY"));
            onBusy();

            return;
          }

          const mapped = mapServerError<Field>(error, {
            BRANCH_NOT_FOUND: "branch",
            BRANCH_EXPORT_DATE_INVALID: "dateFrom",
            BRANCH_EXPORT_DATE_RANGE: "dateTo",
          });

          if (mapped.field) setServerField({ [mapped.field.name]: tErrors(mapped.field.messageKey) });
          else setAlert(mapped.alert ?? null);
        }
      }}
    >
      <div className="space-y-4">
        <FormField id="bx-branch" label={t("branchExport.form.branch")} required error={errorOf("branch")}>
          <Select
            aria-label={t("branchExport.form.branch")}
            dir={i18n.dir()}
            value={values.branchId}
            placeholder={t("branchExport.form.chooseBranch")}
            onValueChange={(branchId) => set({ branchId })}
            options={options}
          />
        </FormField>
        <FormField id="bx-formats" label={t("branchExport.form.formats")} description={t("branchExport.form.formatsHint")} required error={errorOf("formats")}>
          <div className="grid gap-2 sm:grid-cols-3">
            {EXPORT_FORMATS.map((format) => (
              <label key={format} className="flex items-start gap-2 rounded-card border border-border p-3 type-body-sm text-fg">
                <Checkbox
                  checked={values.formats.includes(format)}
                  onCheckedChange={(checked) => set({ formats: toggleFormat(values.formats, format, checked === true) })}
                />
                <span>
                  {t(`branchExport.formats.${format}`)}
                  <span className="block type-caption text-fg-secondary">{t(`branchExport.formatHints.${format}`)}</span>
                </span>
              </label>
            ))}
          </div>
        </FormField>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("branchExport.form.includeArchived")}
            <span className="block type-caption text-fg-secondary">{t("branchExport.form.includeArchivedHint")}</span>
          </span>
          <Switch checked={values.includeArchived} onCheckedChange={(includeArchived) => set({ includeArchived })} />
        </label>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("branchExport.form.includeReference")}
            <span className="block type-caption text-fg-secondary">{t("branchExport.form.includeReferenceHint")}</span>
          </span>
          <Switch checked={values.includeReferenceRows} onCheckedChange={(includeReferenceRows) => set({ includeReferenceRows })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="bx-from" label={t("branchExport.form.dateFrom")} error={errorOf("dateFrom")}>
            <Input id="bx-from" type="date" dir="ltr" value={values.dateFrom} max={values.dateTo || undefined} onChange={(event) => set({ dateFrom: event.target.value })} />
          </FormField>
          <FormField id="bx-to" label={t("branchExport.form.dateTo")} error={errorOf("dateTo")}>
            <Input id="bx-to" type="date" dir="ltr" value={values.dateTo} min={values.dateFrom || undefined} onChange={(event) => set({ dateTo: event.target.value })} />
          </FormField>
        </div>
        <p className="type-caption text-fg-secondary">{t("branchExport.form.datesHint")}</p>
        <FormField id="bx-note" label={t("branchExport.form.note")} error={errorOf("note")}>
          <Textarea id="bx-note" dir="auto" rows={2} maxLength={NOTE_MAX} value={values.note} onChange={(event) => set({ note: event.target.value })} />
        </FormField>
      </div>
    </FormSheet>
  );
}

function JobProgress({ job }: { job: BranchExportJob }) {
  const { t } = useTranslation("restaurant/settings");
  const locale = i18n.resolvedLanguage ?? "en";
  const percent = progressPercent(job.progress);
  const phase = job.progress?.phase;

  return (
    <div className="space-y-1.5">
      <Meter value={percent ?? 0} max={100} label={t("branchExport.progress.label")} tone="brand" />
      <p className="flex flex-wrap justify-between gap-2 type-caption text-fg-secondary">
        <span>
          {job.status === "queued"
            ? t("branchExport.progress.queued")
            : phase && (EXPORT_PHASES as readonly string[]).includes(phase)
              ? t(`branchExport.phases.${phase}`)
              : t("branchExport.progress.working")}
        </span>
        {percent !== null && (
          <span className="tabular-nums">
            {t("branchExport.progress.tables", { done: job.progress?.done ?? 0, total: job.progress?.total ?? 0 })}
            {job.progress?.rows !== undefined && job.progress.rows !== null ? ` · ${t("branchExport.progress.rows", { rows: formatCount(job.progress.rows, locale) })}` : ""}
          </span>
        )}
      </p>
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  const { t } = useTranslation("restaurant/settings");

  return <StatusBadge status={statusTone(status)}>{t(`branchExport.statuses.${status}`, { defaultValue: t("branchExport.statuses.other") })}</StatusBadge>;
}

function DownloadButtons({ job }: { job: BranchExportJob }) {
  const { t } = useTranslation("restaurant/settings");
  const locale = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const [busy, setBusy] = useState<string | null>(null);
  const files = listOf<ExportFile>(job.files);

  if (job.status !== "completed" || files.length === 0) return null;

  const download = async (file: ExportFile) => {
    setBusy(file.format);

    try {
      const result = await downloadBranchExport(job, file);

      /*
       * The server's fingerprint should match
       * the one on the job.
       */
      if (result.sha256 && file.sha256 && result.sha256.toLowerCase() !== file.sha256.toLowerCase()) toast.warning(t("branchExport.download.mismatch"));
      else toast.success(t("branchExport.download.done", { name: result.fileName }));
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <ul className="space-y-2">
      {files.map((file) => (
        <li key={file.format} className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border p-3">
          <div className="min-w-0 space-y-0.5">
            <p className="flex items-center gap-2 type-body-sm font-semibold text-fg">
              <FileSpreadsheet aria-hidden="true" className="size-4 text-fg-secondary" />
              {t(`branchExport.formats.${file.format}`, { defaultValue: file.format })}
            </p>
            <p className="type-caption text-fg-secondary">
              <bdi dir="ltr">{plainText(file.file_name)}</bdi>
              {formatBytes(file.size_bytes, locale) ? <> · <bdi dir="ltr">{formatBytes(file.size_bytes, locale)}</bdi></> : null}
            </p>
            {plainText(file.sha256) && (
              <p className="break-all type-caption text-fg-muted">
                {t("branchExport.detail.sha256")}: <bdi dir="ltr" className="font-mono">{plainText(file.sha256)}</bdi>
              </p>
            )}
          </div>
          <Button size="sm" variant="outline" isLoading={busy === file.format} disabled={busy !== null} onClick={() => void download(file)}>
            <Download aria-hidden="true" className="size-4" />
            {t("branchExport.download.button")}
          </Button>
        </li>
      ))}
    </ul>
  );
}

function LoadHelp() {
  const { t } = useTranslation("restaurant/settings");
  const code = (text: string) => (
    <code dir="ltr" className="block overflow-x-auto whitespace-pre rounded-md bg-surface-muted px-3 py-2 text-start font-mono type-caption text-fg">
      {text}
    </code>
  );

  return (
    <Collapsible title={t("branchExport.help.title")}>
      <ol className="list-decimal space-y-3 ps-5 type-body-sm text-fg">
        <li>{t("branchExport.help.step1")}</li>
        <li>{t("branchExport.help.step2")}</li>
        <li className="space-y-2">
          <span className="block">{t("branchExport.help.step3Empty")}</span>
          {code(LOAD_COMMANDS.empty)}
          <span className="block">{t("branchExport.help.step3Safe")}</span>
          {code(LOAD_COMMANDS.safe)}
        </li>
        <li className="space-y-2">
          <span className="block">{t("branchExport.help.step4")}</span>
          {code(LOAD_COMMANDS.noFk)}
        </li>
      </ol>
      <p className="mt-3 type-caption text-fg-secondary">{t("branchExport.help.secrets")}</p>
      <p className="mt-1 type-caption text-fg-secondary">{t("branchExport.help.noImport")}</p>
    </Collapsible>
  );
}

function DetailSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation("restaurant/settings");
  const { t: tErrors } = useTranslation("errors");
  const locale = i18n.resolvedLanguage ?? "en";
  const query = useBranchExport(id);
  const job = query.data;
  const when = (value: string | null | undefined) => (value ? formatDateTime(value, locale) : null);
  const day = (value: string | null | undefined) => (value ? formatDate(value, locale) : null);
  const manifest = job?.manifest ?? null;
  const tables = manifestTables(manifest, locale.startsWith("ar"));
  const warnings = listOf<unknown>(job?.warnings).map(plainText).filter((text): text is string => Boolean(text));

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="lg" title={job?.branch_name ? t("branchExport.detail.title", { branch: plainText(job.branch_name) }) : t("branchExport.detail.titleNoBranch")} description={job ? when(job.requested_at) : undefined} closeLabel={t("branchExport.close")}>
        <SheetBody className="space-y-4">
          {query.isPending ? (
            <Skeleton className="h-40 w-full" />
          ) : query.isError ? (
            <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : job ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusChip status={job.status} />
                {job.expires_at && job.status === "completed" && <span className="type-caption text-fg-secondary">{t("branchExport.detail.expires", { date: when(job.expires_at) })}</span>}
              </div>
              {isActive(job) && <JobProgress job={job} />}
              {job.status === "failed" && (
                <InfoBanner
                  tone="danger"
                  icon={<CircleAlert />}
                  title={t("branchExport.detail.failed")}
                  description={job.error_code && KNOWN_SERVER_CODES.has(job.error_code) ? tErrors(`server.${job.error_code}`) : t("branchExport.detail.failedHint")}
                />
              )}
              {job.status === "expired" && <InfoBanner tone="warning" icon={<Info />} title={t("branchExport.detail.expired")} description={t("branchExport.detail.expiredHint")} />}
              {warnings.length > 0 && (
                <InfoBanner
                  tone="warning"
                  icon={<TriangleAlert />}
                  title={t("branchExport.detail.warnings", { count: warnings.length })}
                  description={
                    <ul className="list-disc space-y-1 ps-5">
                      {warnings.map((warning, index) => (
                        <li key={index} dir="auto">{warning}</li>
                      ))}
                    </ul>
                  }
                />
              )}
              <DownloadButtons job={job} />
              <DescriptionList columns={2}>
                <DescriptionItem label={t("branchExport.detail.requestedBy")} value={plainText(job.requested_by_name) ? <bdi>{plainText(job.requested_by_name)}</bdi> : null} emptyLabel="—" />
                <DescriptionItem label={t("branchExport.detail.finishedAt")} value={when(job.finished_at)} emptyLabel="—" />
                <DescriptionItem label={t("branchExport.detail.formats")} value={job.formats.map((format) => t(`branchExport.formats.${format}`, { defaultValue: format })).join(" · ")} />
                <DescriptionItem
                  label={t("branchExport.detail.period")}
                  value={job.date_from || job.date_to ? t("branchExport.detail.range", { from: day(job.date_from) ?? "…", to: day(job.date_to) ?? "…" }) : t("branchExport.detail.allDates")}
                />
                <DescriptionItem label={t("branchExport.detail.archived")} value={t(job.include_archived ? "branchExport.detail.yes" : "branchExport.detail.no")} />
                <DescriptionItem label={t("branchExport.detail.reference")} value={t(job.include_reference_rows ? "branchExport.detail.yes" : "branchExport.detail.no")} />
                <DescriptionItem label={t("branchExport.detail.tables")} value={plainText(job.table_count)} emptyLabel="—" />
                <DescriptionItem label={t("branchExport.detail.rows")} value={formatCount(job.row_count, locale)} />
                <DescriptionItem label={t("branchExport.detail.referenceRows")} value={formatCount(job.reference_row_count, locale)} />
                <DescriptionItem label={t("branchExport.detail.downloads")} value={plainText(job.download_count) ?? "0"} />
                {plainText(job.note) && <DescriptionItem label={t("branchExport.detail.note")} value={<span dir="auto">{plainText(job.note)}</span>} />}
              </DescriptionList>
              {manifest && (
                <SectionCard title={t("branchExport.manifest.title")} icon={<Info />}>
                  <DescriptionList columns={2}>
                    <DescriptionItem label={t("branchExport.manifest.tables")} value={tables.length} />
                    <DescriptionItem label={t("branchExport.manifest.empty")} value={listOf(manifest.empty_tables).length} />
                    <DescriptionItem label={t("branchExport.manifest.excluded")} value={listOf(manifest.excluded_tables).length} />
                    <DescriptionItem label={t("branchExport.manifest.lateKeys")} value={listOf(manifest.late_foreign_keys).length} />
                    <DescriptionItem label={t("branchExport.manifest.migration")} value={plainText(manifest.last_migration)} dir="ltr" emptyLabel="—" />
                    <DescriptionItem label={t("branchExport.manifest.checksum")} value={plainText(manifest.checksum) ? <span className="break-all font-mono">{plainText(manifest.checksum)}</span> : null} dir="ltr" emptyLabel="—" />
                  </DescriptionList>
                  {tables.length > 0 && (
                    <Collapsible className="mt-3" title={t("branchExport.manifest.tableList")} meta={<span className="type-caption text-fg-secondary">{tables.length}</span>}>
                      <ul className="divide-y divide-table-divider">
                        {tables.map((row) => (
                          <li key={row.key} className="flex items-center justify-between gap-3 py-2 type-body-sm">
                            <span className="min-w-0 truncate" dir="auto">
                              {row.title}
                              {row.reference && <span className="ms-2 rounded-full bg-surface-muted px-2 py-0.5 type-caption text-fg-secondary">{t("branchExport.manifest.reference")}</span>}
                            </span>
                            <span className="shrink-0 tabular-nums text-fg-secondary">{formatCount(row.rows, locale)}</span>
                          </li>
                        ))}
                      </ul>
                    </Collapsible>
                  )}
                </SectionCard>
              )}
              {job.status === "completed" && <LoadHelp />}
            </>
          ) : null}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

function JobRow({ job, onOpen }: { job: BranchExportJob; onOpen: () => void }) {
  const { t } = useTranslation("restaurant/settings");
  const locale = i18n.resolvedLanguage ?? "en";
  const size = listOf<ExportFile>(job.files).reduce((sum, file) => sum + (Number(file.size_bytes) || 0), 0);

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="min-w-0 space-y-1 text-start" onClick={onOpen}>
          <p className="font-semibold text-fg hover:underline"><bdi>{job.branch_name || t("branchExport.unknownBranch")}</bdi></p>
          <p className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
            {job.requested_at && <span>{formatDateTime(job.requested_at, locale)}</span>}
            {job.requested_by_name && <bdi>{job.requested_by_name}</bdi>}
            <span>{job.formats.map((format) => t(`branchExport.formats.${format}`, { defaultValue: format })).join(" · ")}</span>
            {size > 0 && <bdi dir="ltr">{formatBytes(size, locale)}</bdi>}
          </p>
        </button>
        <div className="flex items-center gap-2">
          <StatusChip status={job.status} />
          <Button size="sm" variant="ghost" onClick={onOpen}>{t("branchExport.open")}</Button>
        </div>
      </div>
      {isActive(job) && <JobProgress job={job} />}
    </li>
  );
}

export function BranchExportPage() {
  const { t } = useTranslation("restaurant/settings");
  const { t: tCommon } = useTranslation("common");
  const canRun = useHeadOfficeCan(BRANCH_EXPORT.run);
  const [status, setStatus] = useState(ALL);
  const [page, setPage] = useState(1);
  const list = useBranchExports({ status: status === ALL ? undefined : status }, page, PAGE_SIZE);
  const [starting, setStarting] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const rows = list.data?.items ?? [];
  const running = activeJob(rows);
  const pageCount = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));

  /*
   * 409 BRANCH_EXPORT_BUSY: show the job that
   * is already queued or running.
   */
  const showRunning = async () => {
    setStarting(false);

    const fresh = await list.refetch();
    const busy = activeJob(fresh.data?.items ?? []);

    if (busy) setViewing(busy.id);
    else {
      setStatus(ALL);
      setPage(1);
    }
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("branchExport.title")}
        description={t("branchExport.description")}
        actions={
          canRun ? (
            <Button disabled={Boolean(running)} onClick={() => setStarting(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("branchExport.start")}
            </Button>
          ) : undefined
        }
      />
      <InfoBanner tone="info" icon={<DatabaseZap />} title={t("branchExport.notice")} description={t("branchExport.noticeHint")} />
      {running && (
        <InfoBanner
          tone="warning"
          icon={<Info />}
          title={t("branchExport.busy", { branch: running.branch_name ?? "" })}
          description={t("branchExport.busyHint")}
          action={<Button size="sm" variant="outline" onClick={() => setViewing(running.id)}>{t("branchExport.open")}</Button>}
        />
      )}
      <SectionCard title={t("branchExport.list")} icon={<FileSpreadsheet />} bodyClassName="px-0 pb-2">
        <div className="px-5 pb-3 sm:max-w-xs">
          <Select
            aria-label={t("branchExport.statusFilter")}
            dir={i18n.dir()}
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={[{ value: ALL, label: t("branchExport.allStatuses") }, ...EXPORT_STATUSES.map((value) => ({ value, label: t(`branchExport.statuses.${value}`) }))]}
          />
        </div>
        {list.isPending ? (
          <Skeleton className="mx-5 h-32" />
        ) : list.isError ? (
          <QueryErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<FileSpreadsheet aria-hidden="true" className="size-6" />} title={t("branchExport.empty")} description={canRun ? t("branchExport.emptyHint") : undefined} />
        ) : (
          <ul className="divide-y divide-table-divider">
            {rows.map((job) => (
              <JobRow key={job.id} job={job} onOpen={() => setViewing(job.id)} />
            ))}
          </ul>
        )}
        {pageCount > 1 && (
          <div className="flex justify-center px-5 pt-3">
            <Pagination
              page={Math.min(page, pageCount)}
              pageCount={pageCount}
              onPageChange={setPage}
              previousLabel={tCommon("composite.previous")}
              nextLabel={tCommon("composite.next")}
              statusLabel={tCommon("composite.paginationStatus", { page, pageCount })}
              getPageLabel={(value) => tCommon("composite.goToPage", { page: value })}
              ariaLabel={tCommon("composite.paginationStatus", { page, pageCount })}
            />
          </div>
        )}
      </SectionCard>
      <LoadHelp />
      {starting && (
        <StartSheet
          onClose={() => setStarting(false)}
          onBusy={() => void showRunning()}
          onStarted={(job) => {
            setStarting(false);
            setViewing(job.id);
          }}
        />
      )}
      {viewing && <DetailSheet id={viewing} onClose={() => setViewing(null)} />}
    </section>
  );
}
