import {
  useState,
} from "react";

import {
  BadgeCheck,
  FileBadge,
  FileDown,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  formatDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  qrPath,
} from "@onsetway/menu-renderer";

import {
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  Pager,
} from "../../templates/Pager";

import {
  ReasonSheet,
} from "../pos/pos-ui";

import {
  RPT,
  TEMPLATE_FIELDS,
  issueProblem,
  paramEntries,
  reportDates,
  reportLabelKey,
  reportTitle,
  shortHash,
  templateBody,
  templateValues,
  verifyUrlProblem,
  type CertifiedStamp,
  type IssueValues,
  type IssuedReport,
  type TemplateField,
} from "./reports-logic";

import {
  useCertifiedCatalog,
  useIssueReport,
  useIssuedReport,
  useIssuedReports,
  useReportTemplate,
  useRevokeReport,
  useSaveReportTemplate,
} from "./reports.queries";

/*
 * ==========================================
 * CERTIFIED REPORTS — /reports/certified (W5 §4)
 * ==========================================
 *
 * Issue a financial statement as a certified
 * file (serial number, verification code, QR
 * and fingerprint), see every report issued and
 * revoke one, and set the letterhead and footer
 * printed on them.
 */
const PAGE_SIZE = 25;

const ALL = "__all__";

function QrCode({ text, label }: { text: string; label: string }) {
  const { size, path } = qrPath(text);

  return (
    <svg role="img" aria-label={label} viewBox={`-2 -2 ${size + 4} ${size + 4}`} className="size-36 rounded-card bg-white p-1 text-black" shapeRendering="crispEdges">
      <path d={path} fill="currentColor" />
    </svg>
  );
}

function StampCard({ stamp, title }: { stamp: CertifiedStamp; title: string }) {
  const { t } = useTranslation("restaurant/reports");

  return (
    <div className="flex flex-col gap-4 rounded-card border border-success/30 bg-success/5 p-4 sm:flex-row sm:items-start">
      {stamp.qrPayload && <QrCode text={stamp.qrPayload} label={t("stamp.qr")} />}
      <dl className="grid min-w-0 flex-1 gap-2 type-body-sm">
        <p className="flex items-center gap-2 font-semibold text-success">
          <BadgeCheck aria-hidden="true" className="size-4" />
          {title}
        </p>
        <div>
          <dt className="type-caption text-fg-secondary">{t("stamp.serial")}</dt>
          <dd><bdi dir="ltr" className="font-mono font-semibold text-fg">{stamp.serial ?? "—"}</bdi></dd>
        </div>
        <div>
          <dt className="type-caption text-fg-secondary">{t("stamp.verifyCode")}</dt>
          <dd><bdi dir="ltr" className="font-mono text-fg">{stamp.verifyCode ?? "—"}</bdi></dd>
        </div>
        {stamp.verifyUrl && (
          <div>
            <dt className="type-caption text-fg-secondary">{t("stamp.verifyUrl")}</dt>
            <dd className="break-all">
              <a href={stamp.verifyUrl} target="_blank" rel="noreferrer" className="text-brand-primary hover:underline" dir="ltr">{stamp.verifyUrl}</a>
            </dd>
          </div>
        )}
        <div>
          <dt className="type-caption text-fg-secondary">{t("stamp.fingerprint")}</dt>
          <dd><bdi dir="ltr" className="font-mono type-caption text-fg-secondary" title={stamp.sha256 ?? undefined}>{shortHash(stamp.sha256)}</bdi></dd>
        </div>
      </dl>
    </div>
  );
}

function stampOf(report: IssuedReport): CertifiedStamp {
  const stamp = report.stamp ?? {};
  const text = (value: unknown) => (typeof value === "string" && value ? value : null);

  return {
    serial: report.serial_no ?? text(stamp.serial_no),
    verifyCode: report.verify_code ?? text(stamp.verify_code),
    verifyUrl: report.verify_url ?? text(stamp.verify_url),
    qrPayload: text(stamp.qr_payload) ?? report.verify_url ?? text(stamp.verify_url),
    sha256: report.content_sha256 ?? text(stamp.content_sha256),
  };
}

function ReportDetails({ id }: { id: string }) {
  const { t } = useTranslation("restaurant/reports");
  const query = useIssuedReport(id);
  const locale = i18n.resolvedLanguage ?? "en";

  if (query.isPending) return <Skeleton className="h-28 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const report = query.data;
  const params = paramEntries(report.params);

  return (
    <div className="space-y-3">
      <StampCard stamp={stampOf(report)} title={t("stamp.issued")} />
      {params.length > 0 && (
        <p className="type-caption text-fg-secondary">
          {params.map(([key, value]) => `${t(`log.params.${key}`)}: ${/^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDay(value, locale) : value}`).join(" · ")}
        </p>
      )}
      {report.status === "revoked" && (
        <InfoBanner tone="danger" title={t("log.revokedOn", { date: report.revoked_at ? formatDateTime(report.revoked_at, locale) : "—" })} description={report.revoke_reason ?? undefined} />
      )}
    </div>
  );
}

function LogTab() {
  const { t } = useTranslation("restaurant/reports");
  const canRevoke = useCan(RPT.revoke);
  const catalog = useCertifiedCatalog(true);
  const revoke = useRevokeReport();
  const [filters, setFilters] = useState({ key: "", status: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<IssuedReport | null>(null);
  const query = useIssuedReports({ report_key: filters.key || undefined, status: filters.status || undefined, from: filters.from || undefined, to: filters.to || undefined, page, limit: PAGE_SIZE });
  const rows = query.data?.items ?? [];
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));
  const locale = i18n.resolvedLanguage ?? "en";
  const set = (patch: Partial<typeof filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          aria-label={t("log.report")}
          dir={i18n.dir()}
          value={filters.key || ALL}
          onValueChange={(value) => set({ key: value === ALL ? "" : value })}
          options={[{ value: ALL, label: t("log.allReports") }, ...(catalog.data ?? []).map((key) => ({ value: key, label: t(reportLabelKey(key), { defaultValue: key }) }))]}
        />
        <Select
          aria-label={t("log.status")}
          dir={i18n.dir()}
          value={filters.status || ALL}
          onValueChange={(value) => set({ status: value === ALL ? "" : value })}
          options={[{ value: ALL, label: t("log.allStatuses") }, { value: "valid", label: t("log.statuses.valid") }, { value: "revoked", label: t("log.statuses.revoked") }]}
        />
        <Input type="date" dir="ltr" aria-label={t("common.from")} title={t("common.from")} value={filters.from} max={filters.to || undefined} onChange={(event) => set({ from: event.target.value })} />
        <Input type="date" dir="ltr" aria-label={t("common.to")} title={t("common.to")} value={filters.to} min={filters.from || undefined} onChange={(event) => set({ to: event.target.value })} />
      </div>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<FileBadge aria-hidden="true" className="size-6" />} title={t("log.empty")} description={t("log.emptyHint")} />
      ) : (
        <ul className="divide-y divide-table-divider rounded-card border border-border bg-surface">
          {rows.map((report) => (
            <li key={report.id} className="space-y-3 px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-fg">{reportTitle(report, locale) ?? t(reportLabelKey(report.report_key), { defaultValue: report.report_key })}</p>
                  <p className="type-caption text-fg-muted">
                    <bdi dir="ltr" className="font-mono">{report.serial_no}</bdi>
                    {" · "}
                    <bdi>{formatDateTime(report.issued_at, locale)}</bdi>
                    {report.issued_by_name && (
                      <>
                        {" · "}
                        <bdi>{report.issued_by_name}</bdi>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={report.status === "revoked" ? "error" : "success"}>{t(`log.statuses.${report.status}`, { defaultValue: report.status })}</StatusBadge>
                  <Button size="sm" variant="ghost" onClick={() => setOpen(open === report.id ? null : report.id)} aria-expanded={open === report.id}>
                    {open === report.id ? t("log.hide") : t("log.details")}
                  </Button>
                  {canRevoke && report.status !== "revoked" && (
                    <Button size="sm" variant="outline" onClick={() => setRevoking(report)}>{t("log.revoke")}</Button>
                  )}
                </div>
              </div>
              {open === report.id && <ReportDetails id={report.id} />}
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pageCount={pages} onPageChange={setPage} />
      {revoking && (
        <ReasonSheet
          title={t("log.revokeTitle", { serial: revoking.serial_no })}
          description={t("log.revokeHint")}
          label={t("log.revokeReason")}
          submitLabel={t("log.revoke")}
          destructive
          onSubmit={async (reason) => {
            await revoke.mutateAsync({ id: revoking.id, reason });
            toast.success(t("log.revoked"));
          }}
          onClose={() => setRevoking(null)}
        />
      )}
    </div>
  );
}

function IssueTab() {
  const { t } = useTranslation("restaurant/reports");
  const catalog = useCertifiedCatalog(true);
  const { branches } = useBranchContext();
  const issue = useIssueReport();
  const showError = useErrorToast();
  const [values, setValues] = useState<IssueValues>({ key: "", format: "xlsx", lang: i18n.resolvedLanguage?.startsWith("ar") ? "ar" : "en", from: "", to: "", asOf: "", branchId: "" });
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<{ stamp: CertifiedStamp; fileName: string } | null>(null);
  const problem = issueProblem(values);
  const dates = values.key ? reportDates(values.key) : "range";
  const set = (patch: Partial<IssueValues>) => setValues((current) => ({ ...current, ...patch }));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form
        className="space-y-4 rounded-card border border-border bg-surface p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setTried(true);

          if (problem) return;

          setResult(null);
          issue
            .mutateAsync(values)
            .then((next) => {
              setResult(next);
              toast.success(t("issue.done"));
            })
            .catch(showError);
        }}
      >
        <FormField id="issue-report" label={t("issue.report")} required error={tried && problem === "issue.errors.report" ? t(problem) : undefined}>
          <Select
            aria-label={t("issue.report")}
            dir={i18n.dir()}
            value={values.key}
            placeholder={t("issue.chooseReport")}
            onValueChange={(key) => set({ key })}
            options={(catalog.data ?? []).map((key) => ({ value: key, label: t(reportLabelKey(key), { defaultValue: key }) }))}
          />
        </FormField>
        {dates === "as-of" ? (
          <FormField id="issue-asof" label={t("issue.asOf")} description={t("issue.asOfHint")}>
            <Input id="issue-asof" type="date" dir="ltr" value={values.asOf} onChange={(event) => set({ asOf: event.target.value })} />
          </FormField>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="issue-from" label={t("common.from")} required={dates === "required-range"} error={tried && problem && problem !== "issue.errors.report" ? t(problem) : undefined}>
              <Input id="issue-from" type="date" dir="ltr" value={values.from} max={values.to || undefined} onChange={(event) => set({ from: event.target.value })} />
            </FormField>
            <FormField id="issue-to" label={t("common.to")} required={dates === "required-range"}>
              <Input id="issue-to" type="date" dir="ltr" value={values.to} min={values.from || undefined} onChange={(event) => set({ to: event.target.value })} />
            </FormField>
          </div>
        )}
        <FormField id="issue-branch" label={t("common.branch")}>
          <Select
            aria-label={t("common.branch")}
            dir={i18n.dir()}
            value={values.branchId || ALL}
            onValueChange={(value) => set({ branchId: value === ALL ? "" : value })}
            options={[{ value: ALL, label: t("common.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="issue-format" label={t("issue.format")}>
            <SegmentedControl aria-label={t("issue.format")} value={values.format} onValueChange={(value) => set({ format: value as IssueValues["format"] })} options={[{ value: "xlsx", label: t("issue.formats.xlsx") }, { value: "csv", label: t("issue.formats.csv") }]} />
          </FormField>
          <FormField id="issue-lang" label={t("issue.language")}>
            <SegmentedControl aria-label={t("issue.language")} value={values.lang} onValueChange={(value) => set({ lang: value as IssueValues["lang"] })} options={[{ value: "ar", label: t("issue.languages.ar") }, { value: "en", label: t("issue.languages.en") }]} />
          </FormField>
        </div>
        <div className="flex justify-end">
          <Button type="submit" isLoading={issue.isPending} loadingText={t("issue.issuing")}>
            <FileDown aria-hidden="true" className="size-4" />
            {t("issue.submit")}
          </Button>
        </div>
      </form>
      <div className="space-y-3">
        <InfoBanner tone="neutral" title={t("issue.howTitle")} description={t("issue.howHint")} />
        {result && <StampCard stamp={result.stamp} title={t("issue.savedAs", { name: result.fileName })} />}
      </div>
    </div>
  );
}

function TemplateTab() {
  const { t } = useTranslation("restaurant/reports");
  const canManage = useCan(RPT.template);
  const query = useReportTemplate(true);
  const save = useSaveReportTemplate();
  const showError = useErrorToast();
  const [edits, setEdits] = useState<Partial<Record<TemplateField, string>>>({});
  const [tried, setTried] = useState(false);

  if (query.isPending) return <Skeleton className="h-60 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const before = templateValues(query.data);
  const values = { ...before, ...edits };
  const body = templateBody(before, values);
  const dirty = Object.keys(body).length > 0;
  const urlProblem = verifyUrlProblem(values.verify_base_url);
  const long = new Set<TemplateField>(["address", "header_note", "footer_text", "certification_phrase", "certification_phrase_ar"]);
  const ltr = new Set<TemplateField>(["tax_number", "phone", "verify_base_url"]);

  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-4">
      {!values.verify_base_url && <InfoBanner tone="warning" title={t("template.setUrlFirst")} />}
      {!canManage && <InfoBanner tone="neutral" title={t("template.readOnly")} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {TEMPLATE_FIELDS.map((field) => (
          <FormField
            key={field}
            id={`tpl-${field}`}
            label={t(`template.fields.${field}`)}
            description={field === "verify_base_url" ? t("template.urlHint") : undefined}
            error={field === "verify_base_url" && tried && urlProblem ? t(urlProblem) : undefined}
            className={long.has(field) ? "sm:col-span-2" : undefined}
          >
            {long.has(field) ? (
              <Textarea id={`tpl-${field}`} rows={2} disabled={!canManage} dir={field.endsWith("_ar") ? "rtl" : undefined} value={values[field]} onChange={(event) => setEdits((current) => ({ ...current, [field]: event.target.value }))} />
            ) : (
              <Input id={`tpl-${field}`} disabled={!canManage} dir={ltr.has(field) ? "ltr" : field.endsWith("_ar") ? "rtl" : undefined} value={values[field]} onChange={(event) => setEdits((current) => ({ ...current, [field]: event.target.value }))} />
            )}
          </FormField>
        ))}
      </div>
      {canManage && (
        <div className="flex justify-end">
          <Button
            disabled={!dirty}
            isLoading={save.isPending}
            onClick={() => {
              setTried(true);

              if (urlProblem) return;

              save
                .mutateAsync(body)
                .then(() => {
                  setEdits({});
                  toast.success(t("template.saved"));
                })
                .catch(showError);
            }}
          >
            {t("common.save")}
          </Button>
        </div>
      )}
    </div>
  );
}

export function CertifiedReportsPage() {
  const { t } = useTranslation("restaurant/reports");
  const canIssue = useCan(RPT.issue);
  const [params, setParams] = useSearchParams();
  const tabs = canIssue ? (["log", "issue", "template"] as const) : (["log", "template"] as const);
  const tab = (tabs as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as string) : "log";

  return (
    <section className="space-y-5">
      <PageHeader title={t("title")} description={t("description")} />
      <Tabs
        value={tab}
        dir={i18n.dir()}
        onValueChange={(value) => {
          setParams((current) => {
            const next = new URLSearchParams(current);

            next.set("tab", value);

            return next;
          }, { replace: true });
        }}
      >
        <TabsList aria-label={t("title")}>
          {tabs.map((value) => (
            <TabsTrigger key={value} value={value}>{t(`tabs.${value}`)}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="log"><LogTab /></TabsContent>
        {canIssue && <TabsContent value="issue"><IssueTab /></TabsContent>}
        <TabsContent value="template"><TemplateTab /></TabsContent>
      </Tabs>
    </section>
  );
}
