import {
  useState,
} from "react";

import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  PlayCircle,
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
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  currencyDecimals,
  formatMoney,
} from "../../../lib/money";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useCountryName,
} from "../components/use-country-name";

import {
  EIN,
  exportDetails,
  exportProblem,
  type ExportValues,
} from "./einvoicing-logic";

import {
  useArchive,
  useArchiveExports,
  useExportArchive,
  useRunArchive,
} from "./einvoicing.queries";

/*
 * ==========================================
 * E-INVOICE ARCHIVE — /tax/einvoicing/archive
 * ==========================================
 *
 * W6 §1.3 (FR-EIV-018): accepted e-invoices are
 * archived about a minute after acceptance and
 * kept for the retention period — never
 * deleted. Export a period (index as CSV, or
 * JSON with the signed files); every export is
 * logged.
 */
const LIMIT = 50;

const ALL = "__all__";

function ExportSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation("restaurant/tax");
  const { branches } = useBranchContext();
  const exportArchive = useExportArchive();
  const showError = useErrorToast();
  const [values, setValues] = useState<ExportValues>({ from: "", to: "", branchId: "", countryCode: "", format: "csv", includePayloads: false });
  const [tried, setTried] = useState(false);
  const problem = exportProblem(values);
  const set = (patch: Partial<ExportValues>) => setValues((current) => ({ ...current, ...patch }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("einvoicing.archive.exportTitle")}
      description={t("einvoicing.archive.exportHint")}
      submitLabel={t("einvoicing.archive.download")}
      isSubmitting={exportArchive.isPending}
      isDirty={Boolean(values.from || values.to)}
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          const result = await exportArchive.mutateAsync(values);

          toast.success(result.documents === null ? t("einvoicing.archive.downloaded") : t("einvoicing.archive.downloadedCount", { count: result.documents }));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="arc-from" label={t("einvoicing.archive.acceptedFrom")} required error={tried && problem ? t(problem) : undefined}>
            <Input id="arc-from" type="date" dir="ltr" value={values.from} max={values.to || undefined} onChange={(event) => set({ from: event.target.value })} />
          </FormField>
          <FormField id="arc-to" label={t("einvoicing.archive.acceptedTo")} required>
            <Input id="arc-to" type="date" dir="ltr" value={values.to} min={values.from || undefined} onChange={(event) => set({ to: event.target.value })} />
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="arc-branch" label={t("einvoicing.archive.branch")}>
            <Select
              aria-label={t("einvoicing.archive.branch")}
              dir={i18n.dir()}
              value={values.branchId || ALL}
              onValueChange={(value) => set({ branchId: value === ALL ? "" : value })}
              options={[{ value: ALL, label: t("filters.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
            />
          </FormField>
          <FormField id="arc-country" label={t("einvoicing.archive.country")}>
            <Input id="arc-country" dir="ltr" maxLength={2} className="uppercase" value={values.countryCode} onChange={(event) => set({ countryCode: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} />
          </FormField>
        </div>
        <FormField id="arc-format" label={t("einvoicing.archive.format")} description={t(`einvoicing.archive.formatHint.${values.format}`)}>
          <SegmentedControl aria-label={t("einvoicing.archive.format")} value={values.format} onValueChange={(value) => set({ format: value as ExportValues["format"] })} options={[{ value: "csv", label: t("einvoicing.archive.formats.csv") }, { value: "json", label: t("einvoicing.archive.formats.json") }]} />
        </FormField>
        {values.format === "json" && (
          <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
            <span>
              {t("einvoicing.archive.payloads")}
              <span className="block type-caption text-fg-secondary">{t("einvoicing.archive.payloadsHint")}</span>
            </span>
            <Switch checked={values.includePayloads} onCheckedChange={(checked) => set({ includePayloads: checked })} />
          </label>
        )}
        <InfoBanner tone="neutral" title={t("einvoicing.archive.limitHint")} />
      </div>
    </FormSheet>
  );
}

function DocumentsTab() {
  const { t } = useTranslation("restaurant/tax");
  const { branches } = useBranchContext();
  const countryName = useCountryName();
  const [filters, setFilters] = useState({ branchId: "", country: "", from: "", to: "" });
  const [offset, setOffset] = useState(0);
  const query = useArchive({ branch_id: filters.branchId || undefined, country_code: filters.country.length === 2 ? filters.country : undefined, from: filters.from || undefined, to: filters.to || undefined, limit: LIMIT, offset });
  const rows = query.data?.items ?? [];
  const total = query.data?.total ?? null;
  const hasMore = total === null ? rows.length === LIMIT : offset + LIMIT < total;
  const locale = i18n.resolvedLanguage ?? "en";
  const branchName = (id: string | null) => (id ? branches.find((branch) => branch.id === id)?.name ?? "—" : "—");
  const set = (patch: Partial<typeof filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setOffset(0);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          aria-label={t("einvoicing.archive.branch")}
          dir={i18n.dir()}
          value={filters.branchId || ALL}
          onValueChange={(value) => set({ branchId: value === ALL ? "" : value })}
          options={[{ value: ALL, label: t("filters.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
        />
        <Input aria-label={t("einvoicing.archive.country")} placeholder={t("einvoicing.archive.country")} dir="ltr" maxLength={2} className="uppercase" value={filters.country} onChange={(event) => set({ country: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} />
        <Input type="date" dir="ltr" aria-label={t("einvoicing.archive.acceptedFrom")} title={t("einvoicing.archive.acceptedFrom")} value={filters.from} max={filters.to || undefined} onChange={(event) => set({ from: event.target.value })} />
        <Input type="date" dir="ltr" aria-label={t("einvoicing.archive.acceptedTo")} title={t("einvoicing.archive.acceptedTo")} value={filters.to} min={filters.from || undefined} onChange={(event) => set({ to: event.target.value })} />
      </div>
      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Archive aria-hidden="true" className="size-6" />} title={t("einvoicing.archive.empty")} description={t("einvoicing.archive.emptyHint")} />
      ) : (
        <div className={`overflow-x-auto rounded-card border border-border bg-surface transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("einvoicing.archive.number")}</TableHead>
                <TableHead>{t("einvoicing.archive.branch")}</TableHead>
                <TableHead>{t("einvoicing.archive.amount")}</TableHead>
                <TableHead>{t("einvoicing.archive.accepted")}</TableHead>
                <TableHead>{t("einvoicing.archive.keptUntil")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.document_id}>
                  <TableCell>
                    <bdi dir="ltr" className="block font-semibold text-fg">{row.local_number ?? "—"}</bdi>
                    <span className="block type-caption text-fg-muted">
                      {t(`einvoicing.archive.kinds.${row.document_kind ?? "invoice"}`, { defaultValue: row.document_kind ?? "" })}
                      {row.authority_reference && (
                        <>
                          {" · "}
                          {t("einvoicing.archive.authorityRef")}: <bdi dir="ltr">{row.authority_reference}</bdi>
                        </>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <bdi>{branchName(row.branch_id)}</bdi>
                    {row.country_code && <span className="block type-caption text-fg-muted">{countryName(row.country_code)}</span>}
                  </TableCell>
                  <TableCell><bdi dir="ltr">{row.total_amount ? `${formatMoney(row.total_amount, locale, currencyDecimals(row.currency_code))} ${row.currency_code ?? ""}` : "—"}</bdi></TableCell>
                  <TableCell><bdi>{row.accepted_at ? formatDateTime(row.accepted_at, locale) : "—"}</bdi></TableCell>
                  <TableCell>
                    <bdi>{row.retention_until ? formatDay(row.retention_until.slice(0, 10), locale) : "—"}</bdi>
                    {row.retention_elapsed && <StatusBadge status="inactive" className="ms-2">{t("einvoicing.archive.retentionElapsed")}</StatusBadge>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {(offset > 0 || hasMore) && (
        <div className="flex items-center justify-center gap-2">
          <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - LIMIT))}>
            <ChevronRight aria-hidden="true" className="size-4 ltr:rotate-180" />
            {t("einvoicing.archive.previous")}
          </Button>
          <Button size="sm" variant="ghost" disabled={!hasMore} onClick={() => setOffset(offset + LIMIT)}>
            {t("einvoicing.archive.next")}
            <ChevronLeft aria-hidden="true" className="size-4 ltr:rotate-180" />
          </Button>
        </div>
      )}
    </div>
  );
}

function ExportsTab() {
  const { t } = useTranslation("restaurant/tax");
  const { branches } = useBranchContext();
  const query = useArchiveExports(true);
  const rows = query.data ?? [];
  const locale = i18n.resolvedLanguage ?? "en";

  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (rows.length === 0) return <EmptyState icon={<Download aria-hidden="true" className="size-6" />} title={t("einvoicing.archive.noExports")} />;

  return (
    <ul className="divide-y divide-table-divider rounded-card border border-border bg-surface">
      {rows.map((row, index) => {
        const details = exportDetails(row.details);
        const when = row.occurred_at ?? row.created_at;
        const branch = details.branchId ? branches.find((entry) => entry.id === details.branchId)?.name : null;

        return (
          <li key={row.id ?? index} className="space-y-1 px-4 py-3">
            <p className="font-semibold text-fg">
              {details.from && details.to ? t("einvoicing.archive.exportPeriod", { from: formatDay(details.from, locale), to: formatDay(details.to, locale) }) : t("einvoicing.archive.exportLine")}
              {details.count !== null && <span className="ms-2 type-caption font-normal text-fg-secondary">{t("einvoicing.archive.documents", { count: details.count })}</span>}
            </p>
            <p className="type-caption text-fg-muted">
              {when && <bdi>{formatDateTime(when, locale)}</bdi>}
              {row.actor_name && <> · <bdi>{row.actor_name}</bdi></>}
              {branch && <> · <bdi>{branch}</bdi></>}
              {details.format && <> · {details.format.toUpperCase()}</>}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function EinvoiceArchivePage() {
  const { t } = useTranslation("restaurant/tax");
  const canExport = useCan(EIN.archiveExport);
  const canManage = useCan(EIN.archiveManage);
  const run = useRunArchive();
  const showError = useErrorToast();
  const [params, setParams] = useSearchParams();
  const [exporting, setExporting] = useState(false);
  const tab = params.get("tab") === "exports" ? "exports" : "documents";

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("einvoicing.archive.title")}
        description={t("einvoicing.archive.description")}
        actions={
          <div className="flex flex-wrap gap-2">
            {canManage && (
              <Button
                variant="outline"
                isLoading={run.isPending}
                onClick={() => {
                  void run
                    .mutateAsync()
                    .then(() => toast.success(t("einvoicing.archive.ran")))
                    .catch(showError);
                }}
              >
                <PlayCircle aria-hidden="true" className="size-4" />
                {t("einvoicing.archive.runNow")}
              </Button>
            )}
            {canExport && (
              <Button onClick={() => setExporting(true)}>
                <Download aria-hidden="true" className="size-4" />
                {t("einvoicing.archive.export")}
              </Button>
            )}
          </div>
        }
      />
      <InfoBanner tone="neutral" title={t("einvoicing.archive.neverDeleted")} />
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
        <TabsList aria-label={t("einvoicing.archive.title")}>
          <TabsTrigger value="documents">{t("einvoicing.archive.tabs.documents")}</TabsTrigger>
          <TabsTrigger value="exports">{t("einvoicing.archive.tabs.exports")}</TabsTrigger>
        </TabsList>
        <TabsContent value="documents"><DocumentsTab /></TabsContent>
        <TabsContent value="exports"><ExportsTab /></TabsContent>
      </Tabs>
      {exporting && <ExportSheet onClose={() => setExporting(false)} />}
    </section>
  );
}
