import {
  useMemo,
  useState,
} from "react";

import {
  Check,
  Download,
  FileDown,
  FileUp,
  Plus,
  X,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  FileDropzone,
  FormField,
  IconButton,
  InfoBanner,
  PageHeader,
  PasswordInput,
  Select,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  Pager,
} from "../../../templates/Pager";

import {
  ReasonSheet,
} from "../../pos/pos-ui";

import {
  RPT,
  blockedReason,
  canImport,
  duplicateModes,
  exportJobProblems,
  exportJobTone,
  importProblems,
  isFullExport,
  localText,
  FULL_EXPORT_REASON_MIN,
  type DataEntity,
  type DuplicateMode,
  type ImportReport,
} from "./centre-logic";

import {
  downloadFile,
  fetchFile,
  importFile,
  useCreateExportJob,
  useDataEntities,
  useExportJobAction,
  useExportJobs,
  useImportLog,
  useToggleEntity,
  type ExportJob,
} from "./centre.api";

import {
  Panel,
  ToneBadge,
} from "./centre-ui";

/*
 * ==========================================
 * IMPORT & EXPORT DATA — /reports/data
 * (R1 §7–8, N3 §3, T1 §4)
 * ==========================================
 *
 * Entities: template → check (writes nothing)
 * → import. Export jobs: a "full" export needs
 * a reason, the password and another person's
 * approval; the file downloads once, by the
 * requester.
 */
type Tab = "entities" | "imports" | "jobs";

const LIMIT = 25;

function ImportSheet({ entity, onClose }: { entity: DataEntity; onClose: () => void }) {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const modes = duplicateModes(entity);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<DuplicateMode>("insert_only");
  const [atomic, setAtomic] = useState(true);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const problems = importProblems(report);

  const run = async (step: "validate" | "commit") => {
    if (!file) return;

    setBusy(true);

    try {
      const result = await importFile(entity.key, step, file, mode, atomic);

      setReport(result);

      if (step === "validate") setChecked(true);
      else {
        toast.success(t("data.import.done", { count: Number(result.inserted ?? result.created ?? 0) + Number(result.updated ?? 0) }));
        onClose();
      }
    } catch (error) {
      const body = (error as { response?: { data?: { report?: ImportReport } } }).response?.data;

      if (body?.report) setReport(body.report);

      showError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("data.import.title", { entity: localText(entity.title, entity.title_ar, language) })}
      description={t("data.import.hint")}
      submitLabel={checked ? t("data.import.commit") : t("data.import.validate")}
      isSubmitting={busy}
      isDirty={Boolean(file)}
      submitDisabled={!file || (checked && problems.length > 0 && atomic)}
      size="lg"
      onSubmit={() => run(checked ? "commit" : "validate")}
    >
      <div className="space-y-4">
        <FileDropzone
          id="dio-file"
          file={file}
          accept=".xlsx,.csv"
          title={t("data.import.file")}
          hint={t("data.import.fileHint")}
          removeLabel={t("data.import.remove")}
          onFileChange={(next) => {
            setFile(next);
            setReport(null);
            setChecked(false);
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="dio-dup" label={t("data.import.onDuplicate")}>
            <Select
              aria-label={t("data.import.onDuplicate")}
              dir={i18n.dir()}
              value={mode}
              onValueChange={(value) => {
                setMode(value as DuplicateMode);
                setChecked(false);
              }}
              options={modes.map((value) => ({ value, label: t(`data.import.modes.${value}`) }))}
            />
          </FormField>
          <label className="flex items-center justify-between gap-3 rounded-card border border-border p-3 type-body-sm text-fg">
            <span>
              {t("data.import.allOrNothing")}
              <span className="block type-caption text-fg-secondary">{t("data.import.allOrNothingHint")}</span>
            </span>
            <Switch
              checked={atomic}
              onCheckedChange={(next) => {
                setAtomic(next);
                setChecked(false);
              }}
            />
          </label>
        </div>
        {report && (
          <div className="space-y-3">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(["total_rows", "valid_rows", "invalid_rows", "failed"] as const).map((key) => (
                <div key={key} className="rounded-card border border-border p-3">
                  <dt className="type-caption text-fg-secondary">{t(`data.import.counts.${key}`)}</dt>
                  <dd className="type-body font-semibold tabular-nums">{Number(report[key] ?? 0)}</dd>
                </div>
              ))}
            </dl>
            {report.atomic === false && <InfoBanner tone="info" title={t("data.import.notAtomic")} />}
            {report.ignored_columns?.length ? <p className="type-caption text-fg-secondary">{t("data.import.ignored", { columns: report.ignored_columns.join("، ") })}</p> : null}
            {problems.length > 0 ? (
              <div className="max-h-72 overflow-auto rounded-card border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("data.import.row")}</TableHead>
                      <TableHead>{t("data.import.column")}</TableHead>
                      <TableHead>{t("data.import.message")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {problems.map((problem, index) => (
                      <TableRow key={index}>
                        <TableCell className="tabular-nums">{problem.row ?? "—"}</TableCell>
                        <TableCell><bdi dir="ltr">{problem.column ?? "—"}</bdi></TableCell>
                        <TableCell><bdi>{problem.message}</bdi></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              checked && <InfoBanner tone="success" title={t("data.import.clean")} />
            )}
          </div>
        )}
      </div>
    </FormSheet>
  );
}

function EntitiesTab() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const canRun = useCan(RPT.importRun);
  const canConfigure = useCan(RPT.dioConfigure);
  const entities = useDataEntities();
  const toggle = useToggleEntity();
  const showError = useErrorToast();
  const [importing, setImporting] = useState<DataEntity | null>(null);
  const rows = entities.data ?? [];

  if (entities.isPending) return <Skeleton className="h-48 w-full" />;
  if (entities.isError) return <QueryErrorState error={entities.error} onRetry={() => void entities.refetch()} />;

  return (
    <>
      <div className="overflow-x-auto rounded-card border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("data.entity")}</TableHead>
              <TableHead>{t("data.kind")}</TableHead>
              <TableHead>{t("data.importStatus")}</TableHead>
              {canConfigure && <TableHead>{t("data.active")}</TableHead>}
              <TableHead><span className="sr-only">{t("data.actions")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((entity) => {
              const reason = blockedReason(entity, language);
              const importable = canImport(entity);

              return (
                <TableRow key={entity.key}>
                  <TableCell className="font-medium">
                    {localText(entity.title, entity.title_ar, language) || t(`data.entities.${entity.key}`, { defaultValue: entity.key })}
                    {entity.is_sensitive && <span className="ms-2 type-caption text-warning">{t("data.sensitive")}</span>}
                  </TableCell>
                  <TableCell>{t(`data.kinds.${entity.kind === "transaction" ? "transaction" : "master"}`)}</TableCell>
                  <TableCell>
                    {importable ? <ToneBadge tone="success">{t("data.importable")}</ToneBadge> : <ToneBadge tone="neutral">{t("data.exportOnly")}</ToneBadge>}
                    {reason && <p className="type-caption text-fg-secondary"><bdi>{reason}</bdi></p>}
                  </TableCell>
                  {canConfigure && (
                    <TableCell>
                      <Switch
                        aria-label={t("data.active")}
                        checked={entity.is_active !== false}
                        disabled={toggle.isPending}
                        onCheckedChange={(active) => {
                          void toggle.mutateAsync({ key: entity.key, active }).catch(showError);
                        }}
                      />
                    </TableCell>
                  )}
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {importable && (
                        <IconButton
                          variant="ghost"
                          aria-label={t("data.template")}
                          icon={<FileDown />}
                          onClick={() => {
                            void downloadFile(`/data-io/entities/${encodeURIComponent(entity.key)}/template`, { format: "xlsx" }, `${entity.key}-template.xlsx`).catch(showError);
                          }}
                        />
                      )}
                      {importable && canRun && <IconButton variant="ghost" aria-label={t("data.import.open")} icon={<FileUp />} onClick={() => setImporting(entity)} />}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {importing && <ImportSheet entity={importing} onClose={() => setImporting(null)} />}
    </>
  );
}

function ImportsTab() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const [page, setPage] = useState(1);
  const log = useImportLog(page, LIMIT);
  const rows = log.data?.items ?? [];

  if (log.isPending) return <Skeleton className="h-48 w-full" />;
  if (log.isError) return <QueryErrorState error={log.error} onRetry={() => void log.refetch()} />;
  if (!rows.length) return <p className="py-6 text-center type-body-sm text-fg-secondary">{t("data.importsEmpty")}</p>;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-card border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("data.when")}</TableHead>
              <TableHead>{t("data.entity")}</TableHead>
              <TableHead>{t("data.import.counts.total_rows")}</TableHead>
              <TableHead>{t("data.import.counts.inserted")}</TableHead>
              <TableHead>{t("data.import.counts.failed")}</TableHead>
              <TableHead>{t("data.by")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={String(row.id ?? index)}>
                <TableCell>{typeof row.created_at === "string" ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                <TableCell>{String(row.entity_title ?? (language.startsWith("ar") ? row.entity_title_ar : undefined) ?? t(`data.entities.${String(row.entity ?? "")}`, { defaultValue: String(row.entity ?? "—") }))}</TableCell>
                <TableCell className="tabular-nums">{String(row.total_rows ?? "—")}</TableCell>
                <TableCell className="tabular-nums">{String(Number(row.inserted ?? row.created ?? 0) + Number(row.updated ?? 0))}</TableCell>
                <TableCell className="tabular-nums">{String(row.failed ?? row.invalid_rows ?? 0)}</TableCell>
                <TableCell>{String(row.created_by_name ?? row.user_name ?? "—")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pager page={page} pageCount={Math.max(1, Math.ceil((log.data?.total ?? 0) / LIMIT))} onPageChange={setPage} />
    </div>
  );
}

function NewJobSheet({ entities, onClose }: { entities: DataEntity[]; onClose: () => void }) {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const canFull = useCan(RPT.fullRequest);
  const create = useCreateExportJob();
  const showError = useErrorToast();
  const [keys, setKeys] = useState<string[]>([]);
  const [format, setFormat] = useState("xlsx");
  const [fullAsked, setFullAsked] = useState(false);
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const exportable = entities.filter((entity) => entity.supports_export !== false && entity.can_export !== false && entity.is_active !== false);
  const full = isFullExport(keys, entities, fullAsked);
  const problems = exportJobProblems(keys, full, reason, password);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("data.jobs.newTitle")}
      description={t("data.jobs.newHint")}
      submitLabel={full ? t("data.jobs.requestApproval") : t("data.jobs.create")}
      isSubmitting={create.isPending}
      isDirty={keys.length > 0}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const job = await create.mutateAsync({
            entity_keys: keys,
            format,
            lang: language.startsWith("ar") ? "ar" : "en",
            ...(full ? { full_export: true, reason: reason.trim(), password } : {}),
          });

          toast.success(job.status === "pending_approval" ? t("data.jobs.waiting") : t("data.jobs.ready"));
          onClose();
        } catch (error) {
          setPassword("");
          showError(error);
        }
      }}
    >
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="type-body-sm font-semibold text-fg">{t("data.jobs.entities")}</legend>
          {tried && problems.keys && <p className="type-caption text-danger">{t("data.jobs.pickOne")}</p>}
          <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
            {exportable.map((entity) => (
              <label key={entity.key} className="flex items-center gap-2 type-body-sm text-fg">
                <Checkbox
                  checked={keys.includes(entity.key)}
                  onCheckedChange={(checked) => setKeys((current) => (checked === true ? [...current, entity.key] : current.filter((key) => key !== entity.key)))}
                />
                <span>
                  {localText(entity.title, entity.title_ar, language) || entity.key}
                  {entity.is_sensitive && <span className="ms-1 type-caption text-warning">{t("data.sensitive")}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <FormField id="job-format" label={t("data.jobs.format")}>
          <Select aria-label={t("data.jobs.format")} dir={i18n.dir()} value={format} onValueChange={setFormat} options={["xlsx", "csv"].map((value) => ({ value, label: t(`centre.formats.${value}`) }))} />
        </FormField>
        {canFull && (
          <label className="flex items-center justify-between gap-3 rounded-card border border-border p-3 type-body-sm text-fg">
            <span>{t("data.jobs.full")}</span>
            <Switch checked={fullAsked} onCheckedChange={setFullAsked} />
          </label>
        )}
        {full && (
          <>
            <InfoBanner tone="warning" title={t("data.jobs.fullNotice")} description={t("data.jobs.fullNoticeHint")} />
            <FormField id="job-reason" label={t("data.jobs.reason")} required error={tried && problems.reason ? t("data.jobs.reasonError", { min: FULL_EXPORT_REASON_MIN }) : undefined}>
              <Textarea id="job-reason" rows={2} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
            </FormField>
            <FormField id="job-password" label={t("data.jobs.password")} required error={tried && problems.password ? t("data.jobs.passwordError") : undefined}>
              <PasswordInput id="job-password" showLabel={t("data.jobs.showPassword")} hideLabel={t("data.jobs.hidePassword")} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </FormField>
          </>
        )}
      </div>
    </FormSheet>
  );
}

function JobsTab() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(RPT.exportCreate);
  const canApprove = useCan(RPT.fullApprove);
  const jobs = useExportJobs();
  const entities = useDataEntities();
  const act = useExportJobAction();
  const showError = useErrorToast();
  const [creating, setCreating] = useState(false);
  const [rejecting, setRejecting] = useState<ExportJob | null>(null);
  const titles = useMemo(() => new Map((entities.data ?? []).map((entity) => [entity.key, localText(entity.title, entity.title_ar, language) || entity.key])), [entities.data, language]);
  const rows = jobs.data ?? [];

  return (
    <Panel
      title={t("data.jobs.title")}
      description={t("data.jobs.description")}
      aside={
        canCreate ? (
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("data.jobs.new")}
          </Button>
        ) : undefined
      }
    >
      {jobs.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : jobs.isError ? (
        <QueryErrorState error={jobs.error} onRetry={() => void jobs.refetch()} />
      ) : !rows.length ? (
        <p className="py-6 text-center type-body-sm text-fg-secondary">{t("data.jobs.empty")}</p>
      ) : (
        <ul className="divide-y divide-table-divider">
          {rows.map((job) => (
            <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 space-y-1">
                <p className="type-body-sm font-semibold text-fg">{(job.entity_keys ?? []).map((key) => titles.get(key) ?? key).join("، ") || "—"}</p>
                <p className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
                  <ToneBadge tone={exportJobTone(job.status)}>{t(`data.jobs.statuses.${job.status ?? "other"}`, { defaultValue: job.status ?? "" })}</ToneBadge>
                  {job.is_full && <span className="text-warning">{t("data.jobs.fullBadge")}</span>}
                  {job.created_at && <span>{formatDateTime(job.created_at, language)}</span>}
                  {job.requested_by_name && <span>{job.requested_by_name}</span>}
                  {job.reason && <bdi>{job.reason}</bdi>}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {job.status === "ready" && job.is_mine !== false && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void fetchFile("get", `/data-io/export-jobs/${encodeURIComponent(job.id)}/download`, {}, `export.${job.format ?? "xlsx"}`)
                        .then(() => {
                          toast.success(t("data.jobs.downloaded"));
                          void jobs.refetch();
                        })
                        .catch(showError);
                    }}
                  >
                    <Download aria-hidden="true" className="size-4" />
                    {t("data.jobs.download")}
                  </Button>
                )}
                {job.status === "pending_approval" && canApprove && job.is_mine !== true && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={act.isPending}
                      onClick={() => {
                        void act
                          .mutateAsync({ id: job.id, action: "approve" })
                          .then(() => toast.success(t("data.jobs.approved")))
                          .catch(showError);
                      }}
                    >
                      <Check aria-hidden="true" className="size-4" />
                      {t("data.jobs.approve")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRejecting(job)}>
                      <X aria-hidden="true" className="size-4" />
                      {t("data.jobs.reject")}
                    </Button>
                  </>
                )}
                {job.status === "pending_approval" && job.is_mine !== false && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={act.isPending}
                    onClick={() => {
                      void act
                        .mutateAsync({ id: job.id, action: "cancel" })
                        .then(() => toast.success(t("data.jobs.cancelled")))
                        .catch(showError);
                    }}
                  >
                    {t("data.jobs.cancel")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {creating && <NewJobSheet entities={entities.data ?? []} onClose={() => setCreating(false)} />}
      {rejecting && (
        <ReasonSheet
          title={t("data.jobs.rejectTitle")}
          description={t("data.jobs.rejectHint")}
          label={t("data.jobs.note")}
          submitLabel={t("data.jobs.reject")}
          onSubmit={async (note) => {
            await act.mutateAsync({ id: rejecting.id, action: "reject", note });
            toast.success(t("data.jobs.rejected"));
          }}
          onClose={() => setRejecting(null)}
        />
      )}
    </Panel>
  );
}

export function DataTransferPage() {
  const { t } = useTranslation("restaurant/reports");
  const [tab, setTab] = useState<Tab>("entities");

  return (
    <section className="space-y-5">
      <PageHeader title={t("data.title")} description={t("data.description")} />
      <Tabs dir={i18n.dir()} value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList aria-label={t("data.title")}>
          {(["entities", "imports", "jobs"] as const).map((key) => <TabsTrigger key={key} value={key}>{t(`data.tabs.${key}`)}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {tab === "entities" ? <EntitiesTab /> : tab === "imports" ? <ImportsTab /> : <JobsTab />}
    </section>
  );
}
