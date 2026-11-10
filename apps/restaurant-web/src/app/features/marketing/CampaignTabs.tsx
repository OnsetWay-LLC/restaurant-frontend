import {
  useState,
} from "react";

import {
  BarChart3,
  Calculator,
  CheckCheck,
  Coins,
  MousePointerClick,
  RefreshCw,
  Send,
  ShieldOff,
  TriangleAlert,
  Users,
} from "lucide-react";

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
  ConfirmDialog,
  InfoBanner,
  Skeleton,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  MKT,
  useAttributions,
  useCampaignMessages,
  usePerformance,
  useRecomputeAttribution,
  type Campaign,
} from "./marketing-common";

import {
  MKT_ERROR_CODES,
  useMktErrorToast,
} from "./marketing-errors";

import {
  MESSAGE_STATUSES,
  numberAt,
  percentOf,
  textAt,
} from "./marketing-logic";

import {
  EmptyLine,
  FilterSelect,
  MessageStatusBadge,
  TablePager,
  TableScroll,
} from "./marketing-ui";

const LIMIT = 50;

/*
 * The messages of one campaign, by state
 * (campaign.view). The phone/e-mail is never
 * shown here: only who and what happened.
 */
export function MessagesTab({
  campaign,
}: {
  campaign: Campaign;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const { t: tErrors } = useTranslation("errors");
  const language = i18n.resolvedLanguage ?? "en";
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const query = useCampaignMessages(campaign.id, { status: status || undefined, page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <FilterSelect
        label={t("messages.status")}
        value={status}
        onChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
        options={MESSAGE_STATUSES.map((item) => ({ value: item, label: t(`messageStatus.${item}`) }))}
        allLabel={t("common.allStates")}
      />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("messages.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("messages.customer")}</TableHead>
                <TableHead>{t("messages.channel")}</TableHead>
                <TableHead>{t("messages.status")}</TableHead>
                <TableHead>{t("messages.sentAt")}</TableHead>
                <TableHead>{t("messages.clickedAt")}</TableHead>
                <TableHead>{t("messages.problem")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><bdi>{row.customer_name || t("messages.unknownCustomer")}</bdi></TableCell>
                  <TableCell>{t(`channels.${row.channel}`)}</TableCell>
                  <TableCell><MessageStatusBadge status={row.status} /></TableCell>
                  <TableCell>{row.delivered_at || row.sent_at ? formatDateTime((row.delivered_at ?? row.sent_at) as string, language) : "—"}</TableCell>
                  <TableCell>{row.clicked_at ? formatDateTime(row.clicked_at, language) : "—"}</TableCell>
                  <TableCell className="type-caption text-fg-secondary">{row.error_code ? (MKT_ERROR_CODES.has(row.error_code) ? tErrors(`server.${row.error_code}`) : t("messages.providerError")) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {query.data && <TablePager page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />}
    </div>
  );
}

function side(data: Record<string, unknown>, key: string): Record<string, unknown> | null {
  const value = data[key];

  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

/*
 * Delivery, clicks and revenue (analytics.view).
 * Cost, margin and ROI come only for
 * analytics.view_margin, and stay empty until
 * COGS is linked (§7).
 */
export function PerformanceTab({
  campaign,
}: {
  campaign: Campaign;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const canMargin = useCan(MKT.analyticsMargin);
  const query = usePerformance(campaign.id);
  const data = query.data && !query.isPlaceholderData ? query.data : null;

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!data) return <Skeleton className="h-60 w-full" />;

  const delivery = side(data, "delivery") ?? data;
  const recipients = numberAt(delivery, ["recipients", "total", "messages"]) ?? 0;
  const sent = numberAt(delivery, ["sent"]) ?? 0;
  const delivered = numberAt(delivery, ["delivered"]) ?? 0;
  const failed = numberAt(delivery, ["failed"]) ?? 0;
  const suppressed = numberAt(delivery, ["suppressed"]) ?? 0;
  const clicked = numberAt(delivery, ["clicked", "clicks"]) ?? 0;
  const revenue = textAt(data, ["revenue", "attributed_revenue"]) ?? numberAt(data, ["revenue", "attributed_revenue"]);
  const orders = numberAt(data, ["attributed_orders", "orders", "invoices"]);
  const cost = textAt(data, ["cost", "actual_cost"]);
  const margin = textAt(data, ["margin", "margin_amount"]);
  const roi = numberAt(data, ["roi"]);
  const control = side(data, "control");
  const treatment = side(data, "treatment") ?? side(data, "target");
  const conclusive = data.conclusive === true;
  const count = (value: number) => value.toLocaleString(language);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile icon={<Users aria-hidden="true" className="size-5" />} label={t("performance.recipients")} value={count(recipients)} />
        <StatTile icon={<Send aria-hidden="true" className="size-5" />} label={t("performance.sent")} value={count(sent)} />
        <StatTile icon={<CheckCheck aria-hidden="true" className="size-5" />} tone="success" label={t("performance.delivered")} value={`${count(delivered)} · ${percentOf(delivered, sent, language)}`} />
        <StatTile icon={<MousePointerClick aria-hidden="true" className="size-5" />} tone="info" label={t("performance.clicked")} value={`${count(clicked)} · ${percentOf(clicked, delivered, language)}`} />
        <StatTile icon={<TriangleAlert aria-hidden="true" className="size-5" />} tone={failed ? "danger" : "neutral"} label={t("performance.failed")} value={count(failed)} />
        <StatTile icon={<ShieldOff aria-hidden="true" className="size-5" />} tone={suppressed ? "warning" : "neutral"} label={t("performance.suppressed")} value={count(suppressed)} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile icon={<Coins aria-hidden="true" className="size-5" />} label={t("performance.revenue")} value={revenue === null ? "—" : format(revenue)} />
        <StatTile icon={<BarChart3 aria-hidden="true" className="size-5" />} label={t("performance.orders")} value={orders === null ? "—" : count(orders)} />
        {canMargin && <StatTile icon={<Calculator aria-hidden="true" className="size-5" />} label={t("performance.cost")} value={cost === null ? "—" : format(cost)} />}
        {canMargin && <StatTile icon={<Calculator aria-hidden="true" className="size-5" />} label={t("performance.margin")} value={margin === null ? t("performance.waitingCogs") : format(margin)} />}
        {canMargin && <StatTile icon={<BarChart3 aria-hidden="true" className="size-5" />} label={t("performance.roi")} value={roi === null ? t("performance.waitingCogs") : percentOf(roi, 1, language)} />}
      </div>

      {(control || treatment) && (
        <section className="space-y-3 rounded-card border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="type-label text-fg">{t("performance.controlTitle")}</h3>
            <Badge variant={conclusive ? "success" : "neutral"}>{t(conclusive ? "performance.conclusive" : "performance.notConclusive")}</Badge>
          </div>
          <p className="type-caption text-fg-secondary">{t("performance.controlHint")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { key: "treatment", box: treatment },
              { key: "control", box: control },
            ].map(({ key, box }) => (
              <div key={key} className="rounded-control border border-border p-3">
                <p className="type-label text-fg">{t(`performance.${key}`)}</p>
                <p className="type-caption text-fg-secondary">{t("performance.customers", { count: numberAt(box, ["customers", "count", "size"]) ?? 0 })}</p>
                <p className="tabular-nums type-body text-fg">{format(textAt(box, ["revenue_per_customer", "rpc"]) ?? numberAt(box, ["revenue_per_customer", "rpc"]))}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/*
 * Each invoice credited to the campaign
 * (analytics.view_margin), and "count again".
 */
export function AttributionsTab({
  campaign,
}: {
  campaign: Campaign;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const showError = useMktErrorToast();
  const recompute = useRecomputeAttribution();
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState(false);
  const query = useAttributions(campaign.id, { page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-caption text-fg-secondary">{t("attributions.hint", { count: campaign.attribution_window_days ?? 7 })}</p>
        <Button variant="outline" size="sm" onClick={() => setConfirm(true)}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t("attributions.recompute")}
        </Button>
      </div>
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("attributions.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("attributions.invoice")}</TableHead>
                <TableHead>{t("messages.customer")}</TableHead>
                <TableHead>{t("attributions.method")}</TableHead>
                <TableHead className="text-end">{t("attributions.revenue")}</TableHead>
                <TableHead className="text-end">{t("performance.margin")}</TableHead>
                <TableHead>{t("attributions.when")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <bdi dir="ltr">{row.invoice_no || "—"}</bdi>
                    {row.reversed_at && <Badge variant="neutral" className="ms-2">{t("attributions.reversed")}</Badge>}
                    {row.is_control && <Badge variant="info" className="ms-2">{t("performance.control")}</Badge>}
                  </TableCell>
                  <TableCell><bdi>{row.customer_name || "—"}</bdi></TableCell>
                  <TableCell>{row.method === "coupon" ? t("attributions.byCoupon") : t("attributions.byWindow")}</TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.revenue)}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.margin_amount ? format(row.margin_amount) : "—"}</TableCell>
                  <TableCell>{row.attributed_at ? formatDateTime(row.attributed_at, language) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {query.data && <TablePager page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />}
      <InfoBanner tone="neutral" title={t("attributions.cogsNote")} />

      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={setConfirm}
          title={t("attributions.recomputeTitle")}
          description={t("attributions.recomputeHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("attributions.recompute")}
          confirmLoadingLabel={t("common.working")}
          confirmVariant="primary"
          onConfirm={async () => {
            await recompute.mutateAsync({ id: campaign.id });
            toast.success(t("attributions.recomputed"));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}
