import {
  useState,
} from "react";

import {
  BellRing,
  Check,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  listOf,
} from "../pos/pos-logic";

import {
  PRM,
  useAcknowledgeAlert,
  useAlerts,
  useApplications,
  useCostReport,
  usePerformance,
  useReviewVariance,
  useVariances,
  type Variance,
} from "./promotions-common";

import {
  usePrmErrorToast,
} from "./promotions-errors";

import {
  language,
  usePromotionNames,
} from "./promotions-hooks";

import {
  APPLICATION_STATUSES,
  CHANNELS,
  VARIANCE_STATUSES,
  defaultRange,
  promoName,
  readPerformance,
  reportRangeProblem,
} from "./promotions.logic";

import {
  EmptyLine,
  Stat,
  TablePager,
  TableScroll,
} from "./promotions-ui";

type Tab = "performance" | "cost" | "applications" | "variances" | "alerts";

interface Filters {
  from: string;
  to: string;
  branch_id: string;
  channel: string;
}

const LIMIT = 50;

/*
 * ==========================================
 * PROMOTION REPORTS — /promotions/reports
 * (PRM §7)
 * ==========================================
 *
 * Worked out live on the server (no export).
 * Each tab shows only with its permission.
 */
export function PromotionReportsPage() {
  const { t } = useTranslation("restaurant/promotions");
  const canReport = useCan(PRM.reportView);
  const canCost = useCan(PRM.costReport);
  const canAudit = useCan(PRM.auditView);
  const canVariance = useCan(PRM.varianceReview);
  const tabs = ([
    ["performance", canReport],
    ["cost", canCost],
    ["applications", canAudit],
    ["variances", canVariance],
    ["alerts", canReport],
  ] as [Tab, boolean][])
    .filter(([, allowed]) => allowed)
    .map(([tab]) => tab);
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab = picked && tabs.includes(picked) ? picked : (tabs[0] ?? "performance");
  const range = defaultRange();
  const [filters, setFilters] = useState<Filters>({ from: range.from, to: range.to, branch_id: "", channel: "" });
  const showsRange = tab !== "alerts" && tab !== "variances";

  return (
    <section className="space-y-5">
      <PageHeader title={t("reports.title")} description={t("reports.description")} />
      {tabs.length > 1 && (
        <div className="overflow-x-auto">
          <SegmentedControl aria-label={t("reports.title")} dir={i18n.dir()} value={tab} onValueChange={(value) => setPicked(value as Tab)} options={tabs.map((value) => ({ value, label: t(`reports.tabs.${value}`) }))} />
        </div>
      )}
      {showsRange && <FilterBar filters={filters} onChange={setFilters} />}
      {tab === "performance" && <PerformanceReport filters={filters} />}
      {tab === "cost" && <CostReport filters={filters} />}
      {tab === "applications" && <ApplicationsReport filters={filters} />}
      {tab === "variances" && <VariancesReport />}
      {tab === "alerts" && <AlertsReport />}
    </section>
  );
}

function FilterBar({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (filters: Filters) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const { branches } = useBranchContext();
  const problem = reportRangeProblem(filters.from, filters.to);

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-3">
      <FormField id="prm-rep-from" label={t("rule.from")}>
        <Input id="prm-rep-from" type="date" dir="ltr" value={filters.from} onChange={(event) => onChange({ ...filters, from: event.target.value })} />
      </FormField>
      <FormField id="prm-rep-to" label={t("rule.to")} error={problem ? t(problem) : undefined}>
        <Input id="prm-rep-to" type="date" dir="ltr" value={filters.to} onChange={(event) => onChange({ ...filters, to: event.target.value })} />
      </FormField>
      <Select
        aria-label={t("common.branch")}
        dir={i18n.dir()}
        value={filters.branch_id || "all"}
        onValueChange={(value) => onChange({ ...filters, branch_id: value === "all" ? "" : value })}
        options={[{ value: "all", label: t("reports.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
      />
      <Select
        aria-label={t("where.channels")}
        dir={i18n.dir()}
        value={filters.channel || "all"}
        onValueChange={(value) => onChange({ ...filters, channel: value === "all" ? "" : value })}
        options={[{ value: "all", label: t("reports.allChannels") }, ...CHANNELS.map((value) => ({ value, label: t(`channels.${value}`) }))]}
      />
    </div>
  );
}

const paramsOf = (filters: Filters) => ({ from: filters.from, to: filters.to, branch_id: filters.branch_id || undefined, channel: filters.channel || undefined });

function PerformanceReport({
  filters,
}: {
  filters: Filters;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const { format } = useMoney();
  const ok = !reportRangeProblem(filters.from, filters.to);
  const query = usePerformance(paramsOf(filters), ok);
  const rows = listOf<unknown>(query.data).map(readPerformance);
  const totals = rows.reduce((sum, row) => ({ redemptions: sum.redemptions + (Number(row.redemptions) || 0), discount: sum.discount + (Number(row.discount) || 0) }), { redemptions: 0, discount: 0 });

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label={t("reports.redemptions")} value={totals.redemptions.toLocaleString(lang)} />
        <Stat label={t("reports.discount")} value={format(totals.discount)} hint={t("reports.grossHint")} />
      </div>
      {rows.length === 0 ? (
        <EmptyLine>{t("reports.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("list.name")}</TableHead>
                <TableHead className="text-end">{t("reports.redemptions")}</TableHead>
                <TableHead className="text-end">{t("reports.discount")}</TableHead>
                <TableHead className="text-end">{t("reports.freeValue")}</TableHead>
                <TableHead className="text-end">{t("reports.gross")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={row.promotionId || index}>
                  <TableCell>
                    {row.promotionId ? (
                      <Link to={`/promotions/${row.promotionId}`} className="font-semibold text-fg underline-offset-4 hover:underline">
                        <bdi>{promoName({ name_ar: row.name, name_en: row.nameEn }, lang)}</bdi>
                      </Link>
                    ) : (
                      <bdi>{promoName({ name_ar: row.name, name_en: row.nameEn }, lang)}</bdi>
                    )}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{Number(row.redemptions).toLocaleString(lang)}</TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.discount)}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.freeValue ? format(row.freeValue) : "—"}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.gross ? format(row.gross) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </div>
  );
}

function CostReport({
  filters,
}: {
  filters: Filters;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const { format } = useMoney();
  const [granularity, setGranularity] = useState("day");
  const ok = !reportRangeProblem(filters.from, filters.to);
  const query = useCostReport({ ...paramsOf(filters), granularity }, ok);
  const rows = listOf<unknown>(query.data).map(readPerformance);

  return (
    <div className="space-y-3">
      <Select aria-label={t("reports.granularity")} dir={i18n.dir()} value={granularity} onValueChange={setGranularity} options={["day", "week", "month"].map((value) => ({ value, label: t(`reports.by.${value}`) }))} />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-64 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("reports.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("reports.period")}</TableHead>
                <TableHead>{t("list.name")}</TableHead>
                <TableHead className="text-end">{t("reports.discount")}</TableHead>
                <TableHead className="text-end">{t("reports.freeValue")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={`${row.period}-${row.promotionId}-${index}`}>
                  <TableCell className="whitespace-nowrap">{row.period || "—"}</TableCell>
                  <TableCell>
                    <bdi>{promoName({ name_ar: row.name, name_en: row.nameEn }, lang)}</bdi>
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.discount)}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.freeValue ? format(row.freeValue) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </div>
  );
}

function ApplicationsReport({
  filters,
}: {
  filters: Filters;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const { format } = useMoney();
  const names = usePromotionNames();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const ok = !reportRangeProblem(filters.from, filters.to);
  const query = useApplications({ ...paramsOf(filters), status: status || undefined, page, limit: LIMIT }, ok);

  return (
    <div className="space-y-3">
      <Select
        aria-label={t("list.status")}
        dir={i18n.dir()}
        value={status || "all"}
        onValueChange={(value) => {
          setStatus(value === "all" ? "" : value);
          setPage(1);
        }}
        options={[{ value: "all", label: t("list.allStatuses") }, ...APPLICATION_STATUSES.map((value) => ({ value, label: t(`applications.status.${value}`) }))]}
      />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-64 w-full" />
      ) : query.data.items.length === 0 ? (
        <EmptyLine>{t("reports.empty")}</EmptyLine>
      ) : (
        <>
          <TableScroll>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reports.date")}</TableHead>
                  <TableHead>{t("list.name")}</TableHead>
                  <TableHead>{t("reports.order")}</TableHead>
                  <TableHead>{t("common.branch")}</TableHead>
                  <TableHead className="text-end">{t("reports.discount")}</TableHead>
                  <TableHead>{t("list.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap">{row.created_at ? formatDateTime(row.created_at, lang) : "—"}</TableCell>
                    <TableCell>
                      <bdi>{row.name_ar || row.name_en ? promoName(row, lang) : row.promotion_name ?? names.byId(row.promotion_id)}</bdi>
                      {row.coupon_code && (
                        <span className="block type-caption text-fg-secondary" dir="ltr">
                          {row.coupon_code}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">{row.order_no !== undefined && row.order_no !== null ? `#${row.order_no}` : "—"}</TableCell>
                    <TableCell>{row.branch_name ?? "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">
                      {format(row.discount_amount ?? 0)}
                      {row.free_item_value && Number(row.free_item_value) > 0 && <span className="block type-caption text-fg-secondary">{t("applications.gift", { amount: format(row.free_item_value) })}</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.status === "committed" ? "success" : row.status === "pending" ? "info" : "neutral"}>{t(`applications.status.${row.status}`, { defaultValue: row.status })}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
          <TablePager page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />
        </>
      )}
    </div>
  );
}

function VariancesReport() {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const { format } = useMoney();
  const [status, setStatus] = useState("pending_review");
  const [page, setPage] = useState(1);
  const query = useVariances({ review_status: status || undefined, page, limit: LIMIT });
  const [reviewing, setReviewing] = useState<Variance | null>(null);

  return (
    <div className="space-y-3">
      <p className="type-caption text-fg-secondary">{t("variances.hint")}</p>
      <Select
        aria-label={t("list.status")}
        dir={i18n.dir()}
        value={status || "all"}
        onValueChange={(value) => {
          setStatus(value === "all" ? "" : value);
          setPage(1);
        }}
        options={[{ value: "all", label: t("list.allStatuses") }, ...VARIANCE_STATUSES.map((value) => ({ value, label: t(`variances.status.${value}`) }))]}
      />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-64 w-full" />
      ) : query.data.items.length === 0 ? (
        <EmptyLine>{t("variances.none")}</EmptyLine>
      ) : (
        <>
          <TableScroll>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reports.date")}</TableHead>
                  <TableHead>{t("list.name")}</TableHead>
                  <TableHead>{t("common.branch")}</TableHead>
                  <TableHead className="text-end">{t("variances.offline")}</TableHead>
                  <TableHead className="text-end">{t("variances.server")}</TableHead>
                  <TableHead className="text-end">{t("variances.difference")}</TableHead>
                  <TableHead>{t("list.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap">{row.created_at ? formatDateTime(row.created_at, lang) : "—"}</TableCell>
                    <TableCell>
                      <bdi>{row.name_ar || row.name_en ? promoName(row, lang) : (row.promotion_name ?? "—")}</bdi>
                      {row.order_no !== undefined && row.order_no !== null && <span className="block type-caption text-fg-secondary">#{row.order_no}</span>}
                    </TableCell>
                    <TableCell>{row.branch_name ?? "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">{row.offline_amount ? format(row.offline_amount) : "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">{row.server_amount ? format(row.server_amount) : "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">{row.variance_amount ? format(row.variance_amount, { signed: true }) : "—"}</TableCell>
                    <TableCell>
                      {row.review_status === "pending_review" ? (
                        <Button size="sm" variant="outline" onClick={() => setReviewing(row)}>
                          {t("variances.review")}
                        </Button>
                      ) : (
                        <Badge variant={row.review_status === "accepted" ? "success" : "warning"}>{t(`variances.status.${row.review_status}`, { defaultValue: row.review_status })}</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
          <TablePager page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />
        </>
      )}
      {reviewing && <ReviewSheet variance={reviewing} onClose={() => setReviewing(null)} />}
    </div>
  );
}

function ReviewSheet({
  variance,
  onClose,
}: {
  variance: Variance;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const showError = usePrmErrorToast();
  const review = useReviewVariance();
  const [accepted, setAccepted] = useState(true);
  const [note, setNote] = useState("");

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("variances.reviewTitle")}
      description={t("variances.reviewHint")}
      submitLabel={t("variances.saveReview")}
      isSubmitting={review.isPending}
      isDirty={Boolean(note)}
      onSubmit={async () => {
        try {
          await review.mutateAsync({ id: variance.id, body: { review_status: accepted ? "accepted" : "disputed", ...(note.trim() ? { review_note: note.trim() } : {}) } });
          toast.success(t("variances.reviewed"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("variances.accept")}
          <span className="block type-caption text-fg-secondary">{t(accepted ? "variances.acceptHint" : "variances.disputeHint")}</span>
        </span>
        <Switch checked={accepted} onCheckedChange={setAccepted} />
      </label>
      <FormField id="prm-variance-note" label={t("actions.note")}>
        <Textarea id="prm-variance-note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function AlertsReport() {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const showError = usePrmErrorToast();
  const [openOnly, setOpenOnly] = useState(true);
  const query = useAlerts(openOnly);
  const acknowledge = useAcknowledgeAlert();

  return (
    <div className="space-y-3">
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("alerts.openOnly")}
          <span className="block type-caption text-fg-secondary">{t("alerts.hint")}</span>
        </span>
        <Switch checked={openOnly} onCheckedChange={setOpenOnly} />
      </label>
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : query.data.length === 0 ? (
        <EmptyLine>{t("alerts.none")}</EmptyLine>
      ) : (
        <ul className="space-y-2">
          {query.data.map((row) => {
            const kind = row.alert_type ?? row.type ?? "budget";

            return (
              <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 rounded-card border border-border bg-surface p-3">
                <div className="flex min-w-0 items-start gap-3">
                  <BellRing aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${row.acknowledged_at ? "text-fg-muted" : "text-warning"}`} />
                  <div className="min-w-0">
                    <p className="type-body-sm font-semibold text-fg">
                      {row.promotion_id ? (
                        <Link to={`/promotions/${row.promotion_id}`} className="underline-offset-4 hover:underline">
                          <bdi>{row.name_ar || row.name_en ? promoName(row, lang) : (row.promotion_name ?? "—")}</bdi>
                        </Link>
                      ) : (
                        <bdi>{row.promotion_name ?? "—"}</bdi>
                      )}
                    </p>
                    <p className="type-caption text-fg-secondary">
                      {(lang.startsWith("ar") && row.message_ar) || t(`alerts.types.${kind}`, { defaultValue: row.message ?? t("alerts.types.budget"), percent: row.percent_used ?? 80 })}
                    </p>
                    {row.created_at && <p className="type-caption text-fg-muted">{formatDateTime(row.created_at, lang)}</p>}
                  </div>
                </div>
                {row.acknowledged_at ? (
                  <Badge variant="neutral">{t("alerts.acknowledged")}</Badge>
                ) : (
                  <Button size="sm" variant="outline" isLoading={acknowledge.isPending && acknowledge.variables === row.id} onClick={() => void acknowledge.mutateAsync(row.id).then(() => toast.success(t("alerts.done"))).catch(showError)}>
                    <Check aria-hidden="true" className="size-4" />
                    {t("alerts.acknowledge")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
