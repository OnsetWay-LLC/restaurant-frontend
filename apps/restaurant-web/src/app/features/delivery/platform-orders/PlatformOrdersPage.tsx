import {
  useMemo,
  useState,
} from "react";

import {
  PackageSearch,
  Plus,
  RotateCcw,
  ShoppingBag,
  Webhook,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
  type DataTableColumnDef,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  Pager,
} from "../../../templates/Pager";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  useMoney,
} from "../../../lib/money";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  useProviders,
} from "../providers/providers.queries";

import {
  ManualOrderSheet,
} from "./ManualOrderSheet";

import {
  PlatformOrderSheet,
} from "./PlatformOrderSheet";

import {
  PO_TONE,
  usePoLabels,
} from "./po-labels";

import {
  usePlatformOrders,
  useRetryWebhookEvent,
  useWebhookEvents,
} from "./po.api";

import {
  PO_STATUSES,
  canRetryEvent,
  type PlatformOrder,
  type WebhookEvent,
} from "./po-logic";

/*
 * ==========================================
 * PLATFORM ORDERS — /delivery/platform-orders
 * ==========================================
 *
 * D1_DLV §5. Orders that came from Talabat,
 * Careem, … (webhook or typed in), their
 * commission and expected payout, and the
 * webhook inbox with a retry for failed
 * events.
 */
const PAGE_SIZE = 20;
const TABS = ["orders", "events"] as const;

export function PlatformOrdersPage() {
  const { t } = useTranslation("restaurant/delivery");
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get("tab") as (typeof TABS)[number]) ? (params.get("tab") as (typeof TABS)[number]) : "orders";

  return (
    <section className="space-y-5">
      <PageHeader title={t("platformOrders.title")} description={t("platformOrders.description")} />
      <Tabs
        dir={i18n.dir()}
        value={tab}
        onValueChange={(value) =>
          setParams(
            (current) => {
              const next = new URLSearchParams(current);

              next.set("tab", value);

              return next;
            },
            { replace: true },
          )
        }
      >
        <TabsList aria-label={t("platformOrders.title")}>
          <TabsTrigger value="orders" icon={<ShoppingBag className="size-4" />}>{t("platformOrders.tabs.orders")}</TabsTrigger>
          <TabsTrigger value="events" icon={<Webhook className="size-4" />}>{t("platformOrders.tabs.events")}</TabsTrigger>
        </TabsList>
        <TabsContent value="orders" className="pt-5">
          <OrdersTab />
        </TabsContent>
        <TabsContent value="events" className="pt-5">
          <EventsTab />
        </TabsContent>
      </Tabs>
    </section>
  );
}

function ProviderFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const providers = useProviders({ status: "all", page: 1, limit: 100 });

  return (
    <FormField id="po-provider-filter" label={t("platformOrders.fields.provider")} className="gap-1 sm:w-60">
      <Select
        aria-label={t("platformOrders.fields.provider")}
        dir={i18n.dir()}
        value={value || "all"}
        onValueChange={(next) => onChange(next === "all" ? "" : next)}
        options={[{ value: "all", label: t("platformOrders.allProviders") }, ...(providers.data?.items ?? []).map((entry) => ({ value: entry.id, label: entry.name }))]}
      />
    </FormField>
  );
}

function OrdersTab() {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const labels = usePoLabels();
  const { selectedBranchId } = useBranchContext();
  const canManage = useCan(DLV_OPS.providerOrderManage);
  const [status, setStatus] = useState("");
  const [providerId, setProviderId] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [manual, setManual] = useState(false);

  const query = usePlatformOrders({
    status: status || undefined,
    providerId: providerId || undefined,
    branchId: selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : undefined,
    page,
    limit: PAGE_SIZE,
  });
  const rows = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const columns = useMemo<DataTableColumnDef<PlatformOrder>[]>(
    () => [
      {
        id: "ref",
        header: t("platformOrders.fields.orderRef"),
        cell: ({ row }) => (
          <button type="button" className="text-start" onClick={() => setOpen(row.original.id)}>
            <bdi dir="ltr" className="font-mono font-semibold text-fg underline-offset-2 hover:underline">{row.original.orderRef}</bdi>
            <p className="type-caption text-fg-muted">{row.original.providerName ?? "—"}</p>
          </button>
        ),
      },
      { id: "branch", header: t("platformOrders.fields.branch"), cell: ({ row }) => <span className="type-body-sm text-fg-secondary">{row.original.branchName ?? "—"}</span> },
      { id: "placed", header: t("platformOrders.fields.placedAt"), cell: ({ row }) => <bdi className="type-body-sm text-fg-secondary">{row.original.placedAt ? formatDateTime(row.original.placedAt, locale) : "—"}</bdi> },
      { id: "status", header: t("platformOrders.fields.status"), cell: ({ row }) => <StatusBadge status={PO_TONE[row.original.status] ?? "inactive"}>{labels.status(row.original.status)}</StatusBadge> },
      { id: "net", header: t("platformOrders.fields.netPayout"), cell: ({ row }) => <bdi className="type-body-sm font-medium text-fg">{money.format(row.original.expectedNetPayout)}</bdi> },
      {
        id: "posting",
        header: t("platformOrders.fields.revenue"),
        cell: ({ row }) =>
          row.original.revenuePostError ? (
            <span className="type-caption font-semibold text-danger">{t("platformOrders.revenueFailed")}</span>
          ) : (
            <span className="type-caption text-fg-muted">{row.original.revenuePosted ? t("platformOrders.revenuePosted") : t("platformOrders.revenueNotPosted")}</span>
          ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, money.format],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <ProviderFilter value={providerId} onChange={(value) => { setProviderId(value); setPage(1); }} />
        {canManage && (
          <Button onClick={() => setManual(true)}>
            <Plus className="size-4" />
            {t("platformOrders.manual.open")}
          </Button>
        )}
      </div>
      <div role="group" aria-label={t("platformOrders.fields.status")} className="flex flex-wrap gap-2">
        <ChoiceChip selected={!status} onClick={() => { setStatus(""); setPage(1); }}>{t("platformOrders.allStatuses")}</ChoiceChip>
        {PO_STATUSES.map((value) => (
          <ChoiceChip key={value} selected={status === value} onClick={() => { setStatus(status === value ? "" : value); setPage(1); }}>{labels.status(value)}</ChoiceChip>
        ))}
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : query.isError ? (
        <ErrorState title={t("platformOrders.error")} onRetry={() => void query.refetch()} retryLabel={t("common.retry")} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<PackageSearch className="size-6" />} title={t("platformOrders.empty")} description={t("platformOrders.emptyHint")} />
      ) : (
        <div className={`rounded-card border border-border bg-surface transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`} aria-busy={query.isFetching}>
          <div className="hidden md:block">
            <DataTable data={rows} columns={columns} enableSorting={false} className="rounded-none border-0" />
          </div>
          <ul className="divide-y divide-table-divider md:hidden">
            {rows.map((order) => (
              <li key={order.id}>
                <button type="button" onClick={() => setOpen(order.id)} className="flex w-full items-start justify-between gap-3 px-4 py-3 text-start">
                  <div className="min-w-0 space-y-1">
                    <bdi dir="ltr" className="font-mono font-semibold text-fg">{order.orderRef}</bdi>
                    <p className="type-caption text-fg-muted">{[order.providerName, order.branchName].filter(Boolean).join(" · ")}</p>
                    <StatusBadge status={PO_TONE[order.status] ?? "inactive"}>{labels.status(order.status)}</StatusBadge>
                  </div>
                  <bdi className="type-body-sm font-semibold text-fg">{money.format(order.expectedNetPayout)}</bdi>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />

      {open && <PlatformOrderSheet orderId={open} onOpenChange={(value) => !value && setOpen(null)} />}
      {manual && <ManualOrderSheet onClose={() => setManual(false)} />}
    </div>
  );
}

const EVENT_TONE: Record<string, StatusBadgeStatus> = {
  received: "pending",
  processed: "success",
  duplicate: "inactive",
  ignored: "inactive",
  failed: "error",
  error: "error",
  dead_letter: "error",
};

function EventsTab() {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(DLV_OPS.providerOrderManage);
  const [status, setStatus] = useState("");
  const [providerId, setProviderId] = useState("");
  const [page, setPage] = useState(1);
  const query = useWebhookEvents({ status: status || undefined, providerId: providerId || undefined, page, limit: PAGE_SIZE });
  const retry = useRetryWebhookEvent();
  const errorToast = useErrorToast();
  const rows = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));
  const statusLabel = (value: string) => t(`webhooks.status.${value}`, { defaultValue: t("webhooks.status.other") });
  const typeLabel = (value: string | null) => (value ? t(`webhooks.type.${value.replace(".", "_")}`, { defaultValue: t("webhooks.type.other") }) : "—");

  const retryButton = (event: WebhookEvent) =>
    canManage && canRetryEvent(event) ? (
      <Button
        variant="outline"
        size="sm"
        disabled={retry.isPending}
        onClick={() => {
          retry
            .mutateAsync(event.id)
            .then(() => toast.success(t("webhooks.retried")))
            .catch(errorToast);
        }}
      >
        <RotateCcw className="size-4" />
        {t("webhooks.retry")}
      </Button>
    ) : null;

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("webhooks.description")}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <ProviderFilter value={providerId} onChange={(value) => { setProviderId(value); setPage(1); }} />
        <FormField id="wh-status" label={t("platformOrders.fields.status")} className="gap-1 sm:w-48">
          <Select
            aria-label={t("platformOrders.fields.status")}
            dir={i18n.dir()}
            value={status || "all"}
            onValueChange={(value) => { setStatus(value === "all" ? "" : value); setPage(1); }}
            options={[{ value: "all", label: t("platformOrders.allStatuses") }, ...["received", "processed", "duplicate", "failed"].map((value) => ({ value, label: statusLabel(value) }))]}
          />
        </FormField>
      </div>
      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <ErrorState title={t("webhooks.error")} onRetry={() => void query.refetch()} retryLabel={t("common.retry")} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Webhook className="size-6" />} title={t("webhooks.empty")} />
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {rows.map((event) => (
            <li key={event.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-fg">{typeLabel(event.eventType)}</span>
                  <StatusBadge status={EVENT_TONE[event.status] ?? "inactive"}>{statusLabel(event.status)}</StatusBadge>
                </p>
                <p className="type-caption text-fg-muted">
                  {[event.providerName, event.orderRef].filter(Boolean).join(" · ")}
                  {event.receivedAt && <> · <bdi>{formatDateTime(event.receivedAt, locale)}</bdi></>}
                  {event.attempts > 1 && <> · {t("webhooks.attempts", { count: event.attempts })}</>}
                </p>
                {event.error && <p className="type-caption text-danger">«{event.error}»</p>}
              </div>
              {retryButton(event)}
            </li>
          ))}
        </ul>
      )}
      <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />
    </div>
  );
}
