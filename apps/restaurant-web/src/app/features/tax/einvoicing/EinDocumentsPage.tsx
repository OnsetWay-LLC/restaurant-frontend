import {
  useState,
} from "react";

import {
  AlarmClock,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  FileCheck2,
  Hourglass,
  PlayCircle,
  ReceiptText,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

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
  EmptyState,
  Input,
  PageHeader,
  SearchInput,
  Select,
  Skeleton,
  StatTile,
  StatusBadge,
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
  currencyDecimals,
  formatMoney,
} from "../../../lib/money";

import {
  useCountryName,
} from "../components/use-country-name";

import {
  EIN_DOC,
  EIN_KINDS,
  EIN_SOURCE_TYPES,
  EIN_STATUSES,
  EMPTY_FILTERS,
  deadlineState,
  documentParams,
  hasFilters,
  isKnownStatus,
  statusTone,
  summaryCount,
  type DocFilters,
} from "./ein-documents";

import {
  useEinDocuments,
  useEinSummary,
  useRunQueue,
} from "./ein.api";

/*
 * ==========================================
 * E-INVOICES — /tax/einvoicing/documents
 * ==========================================
 *
 * EIN §4–§5: every invoice, refund and credit
 * note sent (or waiting) to the tax authority.
 * The sale is never held by this: it's printed
 * at once and sent in the background. Rejected
 * and failed documents need someone — the
 * summary counts them.
 */
const LIMIT = 50;

const ALL = "__all__";

export function EinStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation("restaurant/tax");

  return <StatusBadge status={statusTone(status)}>{isKnownStatus(status) ? t(`einDocs.status.${status}`) : t("einDocs.status.unknown")}</StatusBadge>;
}

function SummaryStrip({ branchId, from, to }: { branchId: string; from: string; to: string }) {
  const { t } = useTranslation("restaurant/tax");
  const summary = useEinSummary({ branch_id: branchId || undefined, from: from || undefined, to: to || undefined }, true);
  const data = summary.data;

  if (summary.isPending) return <Skeleton className="h-24 w-full" />;
  if (summary.isError) return null;

  const attention = Number(data?.needs_attention ?? 0);
  const past = Number(data?.past_deadline ?? 0);
  const near = Number(data?.near_deadline ?? 0);
  const waiting = summaryCount(data, "pending") + summaryCount(data, "submitted");

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile icon={<FileCheck2 aria-hidden="true" className="size-5" />} label={t("einDocs.summary.accepted")} value={summaryCount(data, "accepted")} tone="success" />
      <StatTile icon={<Hourglass aria-hidden="true" className="size-5" />} label={t("einDocs.summary.waiting")} value={waiting} tone={waiting ? "info" : "neutral"} />
      <StatTile icon={<CircleAlert aria-hidden="true" className="size-5" />} label={t("einDocs.summary.needsAttention")} value={attention} tone={attention ? "danger" : "neutral"} />
      <StatTile
        icon={<AlarmClock aria-hidden="true" className="size-5" />}
        label={t("einDocs.summary.deadlines")}
        value={t("einDocs.summary.deadlineValue", { past, near })}
        tone={past ? "danger" : near ? "warning" : "neutral"}
      />
    </div>
  );
}

export function EinDocumentsPage() {
  const { t } = useTranslation("restaurant/tax");
  const { branches } = useBranchContext();
  const countryName = useCountryName();
  const canSummary = useCan(EIN_DOC.reportView);
  const canRun = useCan(EIN_DOC.retry);
  const run = useRunQueue();
  const showError = useErrorToast();
  const [filters, setFilters] = useState<DocFilters>(EMPTY_FILTERS);
  const [offset, setOffset] = useState(0);
  const query = useEinDocuments(documentParams(filters, LIMIT, offset));
  const rows = query.data?.items ?? [];
  const total = query.data?.total ?? null;
  const hasMore = total === null ? rows.length === LIMIT : offset + LIMIT < total;
  const locale = i18n.resolvedLanguage ?? "en";
  const countries = [...new Set(branches.map((branch) => branch.countryCode).filter(Boolean))].sort();
  const branchName = (id: string | null) => (id ? branches.find((branch) => branch.id === id)?.name ?? "—" : "—");
  const set = (patch: Partial<DocFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setOffset(0);
  };
  const select = (value: string) => (value === ALL ? "" : value);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("einDocs.title")}
        description={t("einDocs.description")}
        actions={
          canRun ? (
            <Button
              variant="outline"
              isLoading={run.isPending}
              onClick={() => {
                void run
                  .mutateAsync()
                  .then((result) => toast.success(t("einDocs.queueRan", { count: Number(result?.processed ?? 0) + Number(result?.polled ?? 0) })))
                  .catch(showError);
              }}
            >
              <PlayCircle aria-hidden="true" className="size-4" />
              {t("einDocs.runQueue")}
            </Button>
          ) : null
        }
      />
      {canSummary && <SummaryStrip branchId={filters.branchId} from={filters.from} to={filters.to} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput aria-label={t("einDocs.searchNumber")} placeholder={t("einDocs.searchNumber")} dir="ltr" value={filters.number} onChange={(event) => set({ number: event.target.value })} />
        <Select
          aria-label={t("einDocs.fields.status")}
          dir={i18n.dir()}
          value={filters.status || ALL}
          onValueChange={(value) => set({ status: select(value) })}
          options={[{ value: ALL, label: t("filters.allStatuses") }, ...EIN_STATUSES.map((status) => ({ value: status, label: t(`einDocs.status.${status}`) }))]}
        />
        <Select
          aria-label={t("einDocs.fields.branch")}
          dir={i18n.dir()}
          value={filters.branchId || ALL}
          onValueChange={(value) => set({ branchId: select(value) })}
          options={[{ value: ALL, label: t("filters.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
        />
        <Select
          aria-label={t("einDocs.fields.country")}
          dir={i18n.dir()}
          value={filters.country || ALL}
          onValueChange={(value) => set({ country: select(value) })}
          options={[{ value: ALL, label: t("einDocs.allCountries") }, ...countries.map((code) => ({ value: code, label: countryName(code) }))]}
        />
        <Select
          aria-label={t("einDocs.fields.source")}
          dir={i18n.dir()}
          value={filters.sourceType || ALL}
          onValueChange={(value) => set({ sourceType: select(value) })}
          options={[{ value: ALL, label: t("einDocs.allSources") }, ...EIN_SOURCE_TYPES.map((type) => ({ value: type, label: t(`einDocs.source.${type}`) }))]}
        />
        <Select
          aria-label={t("einDocs.fields.kind")}
          dir={i18n.dir()}
          value={filters.kind || ALL}
          onValueChange={(value) => set({ kind: select(value) })}
          options={[{ value: ALL, label: t("einDocs.allKinds") }, ...EIN_KINDS.map((kind) => ({ value: kind, label: t(`einvoicing.archive.kinds.${kind}`) }))]}
        />
        <Input type="date" dir="ltr" aria-label={t("einDocs.createdFrom")} title={t("einDocs.createdFrom")} value={filters.from} max={filters.to || undefined} onChange={(event) => set({ from: event.target.value })} />
        <Input type="date" dir="ltr" aria-label={t("einDocs.createdTo")} title={t("einDocs.createdTo")} value={filters.to} min={filters.from || undefined} onChange={(event) => set({ to: event.target.value })} />
      </div>
      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<ReceiptText aria-hidden="true" className="size-6" />}
          title={hasFilters(filters) ? t("einDocs.emptyFiltered") : t("einDocs.empty")}
          description={hasFilters(filters) ? undefined : t("einDocs.emptyHint")}
          action={hasFilters(filters) ? <Button variant="ghost" onClick={() => set(EMPTY_FILTERS)}>{t("einDocs.clearFilters")}</Button> : undefined}
        />
      ) : (
        <div className={`overflow-x-auto rounded-card border border-border bg-surface transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("einDocs.fields.number")}</TableHead>
                <TableHead>{t("einDocs.fields.status")}</TableHead>
                <TableHead>{t("einDocs.fields.branch")}</TableHead>
                <TableHead>{t("einDocs.fields.total")}</TableHead>
                <TableHead>{t("einDocs.fields.created")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const deadline = deadlineState(row);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link to={`/tax/einvoicing/documents/${row.id}`} className="font-semibold text-brand-primary underline-offset-4 hover:underline">
                        <bdi dir="ltr">{row.local_number ?? t("einDocs.noNumber")}</bdi>
                      </Link>
                      <span className="block type-caption text-fg-muted">{t(`einDocs.source.${row.source_type}`, { defaultValue: t("einDocs.source.other") })}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <EinStatusBadge status={String(row.status)} />
                        {deadline && <StatusBadge status={deadline === "past" ? "error" : "warning"}>{t(`einDocs.deadline.${deadline}`)}</StatusBadge>}
                      </div>
                      {row.status === "pending" && row.next_attempt_at && (
                        <span className="mt-1 block type-caption text-fg-muted">{t("einDocs.nextAttempt", { time: formatDateTime(row.next_attempt_at, locale) })}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <bdi>{branchName(row.branch_id)}</bdi>
                      {row.country_code && <span className="block type-caption text-fg-muted">{countryName(row.country_code)}</span>}
                    </TableCell>
                    <TableCell>
                      <bdi dir="ltr">{row.total_amount ? `${formatMoney(row.total_amount, locale, currencyDecimals(row.currency_code))} ${row.currency_code ?? ""}` : "—"}</bdi>
                    </TableCell>
                    <TableCell><bdi>{row.created_at ? formatDateTime(row.created_at, locale) : "—"}</bdi></TableCell>
                  </TableRow>
                );
              })}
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
    </section>
  );
}
