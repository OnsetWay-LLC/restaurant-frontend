import {
  useState,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  Bell,
  MessageSquareReply,
  ShieldCheck,
  Star,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  EmptyState,
  PageHeader,
  Pagination,
  RatingStars,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
} from "@onsetway/ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  BranchSelect,
  DayInput,
} from "../pos/pos-ui";

import {
  CHANNELS,
  PAGE_SIZE,
  RATING_STATUSES,
  RTG,
  useAlerts,
  useFlagged,
  useRatings,
  type RatingFilters,
  type RatingRow,
} from "./ratings-common";

const STATUS_TONE = {
  published: "success",
  flagged: "warning",
  hidden: "neutral",
  removed_soft: "danger",
} as const;

const ALL = "all";

/*
 * ==========================================
 * GUEST RATINGS — /ratings (N4 RTG §2.3)
 * ==========================================
 *
 * Every rating with filters, the review queue
 * (suspicious ones, for moderators) and the
 * low-rating alerts.
 */
export function RatingsPage() {
  const { t } = useTranslation("restaurant/pos");
  const canModerate = useCan(RTG.moderate);
  const [branchId, setBranchId] = usePageBranch();
  const [view, setView] = useState<"all" | "queue" | "alerts">("all");

  return (
    <section className="space-y-5">
      <PageHeader title={t("ratings.title")} description={t("ratings.description")} />
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <BranchSelect value={branchId} onChange={setBranchId} withAll />
        <SegmentedControl
          aria-label={t("ratings.view")}
          dir={i18n.dir()}
          value={view}
          onValueChange={(next) => setView(next as typeof view)}
          options={[
            { value: "all", label: t("ratings.views.all"), icon: <Star /> },
            ...(canModerate ? [{ value: "queue", label: t("ratings.views.queue"), icon: <ShieldCheck /> }] : []),
            { value: "alerts", label: t("ratings.views.alerts"), icon: <Bell /> },
          ]}
        />
      </div>
      {view === "all" && <AllRatings branchId={branchId} />}
      {view === "queue" && canModerate && <Queue branchId={branchId} />}
      {view === "alerts" && <Alerts branchId={branchId} />}
    </section>
  );
}

function AllRatings({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/pos");
  const dir = i18n.dir();
  const [filters, setFilters] = useState<Omit<RatingFilters, "branchId">>({ from: "", to: "", status: "", minRating: "", maxRating: "", channel: "", unanswered: false, page: 1 });
  const query = useRatings({ ...filters, branchId });
  const set = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));
  const starOptions = [{ value: ALL, label: t("ratings.anyStars") }, ...[1, 2, 3, 4, 5].map((value) => ({ value: String(value), label: t("ratings.stars", { count: value }) }))];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <DayInput id="rtg-from" label={t("common.from")} value={filters.from} onChange={(from) => set({ from })} />
        <DayInput id="rtg-to" label={t("common.to")} value={filters.to} onChange={(to) => set({ to })} />
        <div className="w-full sm:w-44">
          <Select aria-label={t("ratings.status")} dir={dir} value={filters.status || ALL} onValueChange={(value) => set({ status: value === ALL ? "" : (value as RatingFilters["status"]) })} options={[{ value: ALL, label: t("ratings.anyStatus") }, ...RATING_STATUSES.map((value) => ({ value, label: t(`ratings.statuses.${value}`) }))]} />
        </div>
        <div className="w-full sm:w-40">
          <Select aria-label={t("ratings.minStars")} dir={dir} value={filters.minRating || ALL} onValueChange={(value) => set({ minRating: value === ALL ? "" : value })} options={starOptions} />
        </div>
        <div className="w-full sm:w-40">
          <Select aria-label={t("ratings.maxStars")} dir={dir} value={filters.maxRating || ALL} onValueChange={(value) => set({ maxRating: value === ALL ? "" : value })} options={starOptions} />
        </div>
        <div className="w-full sm:w-44">
          <Select aria-label={t("ratings.channel")} dir={dir} value={filters.channel || ALL} onValueChange={(value) => set({ channel: value === ALL ? "" : value })} options={[{ value: ALL, label: t("ratings.anyChannel") }, ...CHANNELS.map((value) => ({ value, label: t(`ratings.channels.${value}`) }))]} />
        </div>
        <label className="flex items-center gap-2 type-body-sm text-fg">
          <Switch checked={filters.unanswered} onCheckedChange={(unanswered) => set({ unanswered })} />
          {t("ratings.unanswered")}
        </label>
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.rows.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-8">
          <EmptyState icon={<Star aria-hidden="true" className="size-6" />} title={t("ratings.empty")} description={t("ratings.emptyHint")} />
        </div>
      ) : (
        <>
          <RatingList rows={query.data.rows} />
          {pageCount > 1 && (
            <Pagination
              page={filters.page}
              pageCount={pageCount}
              onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
              previousLabel={t("ratings.previous")}
              nextLabel={t("ratings.next")}
              statusLabel={t("ratings.page", { page: filters.page, count: pageCount })}
              getPageLabel={(page) => t("ratings.goToPage", { page })}
              ariaLabel={t("ratings.pages")}
            />
          )}
        </>
      )}
    </div>
  );
}

function Queue({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/pos");
  const query = useFlagged(branchId);

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface py-8">
        <EmptyState icon={<ShieldCheck aria-hidden="true" className="size-6" />} title={t("ratings.queueEmpty")} description={t("ratings.queueHint")} />
      </div>
    );
  }

  return <RatingList rows={query.data} />;
}

function Alerts({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const query = useAlerts(branchId);

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface py-8">
        <EmptyState icon={<Bell aria-hidden="true" className="size-6" />} title={t("ratings.alertsEmpty")} description={t("ratings.alertsHint")} />
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border rounded-card border border-border bg-surface">
      {query.data.map((row) => {
        const body = (
          <>
            <p className="type-body-sm font-semibold text-fg">{t(row.kind === "rtg.low_item_rating" ? "ratings.alertItem" : "ratings.alertLow", { no: row.orderNo ?? "—", stars: row.overall ?? "—" })}</p>
            {row.at && <p className="type-caption text-fg-secondary">{formatDateTime(row.at, language)}</p>}
          </>
        );

        return (
          <li key={row.id} className="p-3">
            {row.ratingId ? (
              <Link to={`/ratings/${row.ratingId}`} className="block hover:underline">
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

function RatingList({ rows }: { rows: RatingRow[] }) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";

  return (
    <ul className="divide-y divide-border rounded-card border border-border bg-surface">
      {rows.map((row) => (
        <li key={row.id}>
          <Link to={`/ratings/${row.id}`} className="flex flex-col gap-2 p-4 hover:bg-surface-muted sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <RatingStars value={row.overall} label={t("ratings.overallOf", { count: row.overall })} />
                <Badge variant={STATUS_TONE[row.status]}>{t(`ratings.statuses.${row.status}`)}</Badge>
                {row.verified && <Badge variant="info">{t("ratings.verified")}</Badge>}
                {row.response && (
                  <Badge variant="neutral">
                    <MessageSquareReply aria-hidden="true" className="size-3.5" />
                    {t("ratings.replied")}
                  </Badge>
                )}
              </div>
              {row.comment && <p className="line-clamp-2 type-body-sm text-fg"><bdi>{row.comment}</bdi></p>}
              <p className="type-caption text-fg-secondary">
                {[row.branchName, row.orderNo ? t("ratings.order", { no: row.orderNo }) : null, t(`ratings.channels.${row.channel}`, { defaultValue: t("ratings.channels.platform") }), row.customerName].filter(Boolean).join(" · ")}
              </p>
            </div>
            {row.ratedAt && <span className="shrink-0 type-caption text-fg-secondary">{formatDateTime(row.ratedAt, language)}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
