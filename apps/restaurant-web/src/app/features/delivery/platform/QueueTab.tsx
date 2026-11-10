import {
  useState,
} from "react";

import {
  Eye,
  RotateCcw,
  Send,
  Trash2,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  ChoiceChip,
  ConfirmDialog,
  DataTable,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  ErrorState,
  FormField,
  RowActionsMenu,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  StatusBadge,
  toast,
  type DataTableColumnDef,
  type RowActionItem,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  Pager,
} from "../../../templates/Pager";

import {
  canDiscard,
  canRetry,
  QUEUE_TONE,
} from "./platform-logic";

import {
  useQueue,
  useQueueAction,
  useQueueItem,
  useQueueStats,
} from "./platform.queries";

import {
  useActionLabel,
  usePlatformLookups,
} from "./platform-hooks";

import {
  JsonBlock,
} from "./platform-ui";

import {
  QUEUE_ACTIONS,
  QUEUE_STATUSES,
  type QueueItem,
  type QueueStatus,
} from "./platform.types";

/*
 * ==========================================
 * OUTBOUND QUEUE (N5 §4)
 * ==========================================
 *
 * What we tell the platforms (accept, reject,
 * ready, picked up, cancel, menu). A worker
 * sends it every 15 s with retries; failures
 * end in "dead letter" (red). Refreshes every
 * 15 s.
 */
const PAGE_SIZE = 20;

function QueueDetailSheet({
  id,
  onOpenChange,
}: {
  id: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const query = useQueueItem(id);
  const lookups = usePlatformLookups();
  const actionLabel = useActionLabel();
  const item = query.data;

  return (
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent size="lg" title={t("platform.queue.detailTitle")} closeLabel={t("common.close")}>
        <SheetBody className="space-y-5">
          {query.isPending ? (
            <Skeleton className="h-64 w-full" />
          ) : query.isError || !item ? (
            <ErrorState
              title={t("platform.queue.error")}
              onRetry={() => {
                void query.refetch();
              }}
              retryLabel={t("common.retry")}
            />
          ) : (
            <>
              <DescriptionList columns={2}>
                <DescriptionItem label={t("platform.queue.columns.status")} value={<StatusBadge status={QUEUE_TONE[item.status]}>{t(`platform.queue.status.${item.status}`)}</StatusBadge>} />
                <DescriptionItem label={t("platform.queue.columns.action")} value={actionLabel(item.action)} />
                <DescriptionItem label={t("platform.queue.columns.provider")} value={lookups.providerName(item.provider_id, item.provider_name)} />
                <DescriptionItem label={t("platform.queue.columns.branch")} value={item.branch_id ? lookups.branchName(item.branch_id, item.branch_name) : null} emptyLabel="—" />
                <DescriptionItem label={t("platform.queue.columns.order")} value={item.external_order_id} dir="ltr" emptyLabel="—" />
                <DescriptionItem label={t("platform.queue.columns.attempts")} value={String(item.attempts)} />
                <DescriptionItem label={t("platform.queue.createdAt")} value={formatDateTime(item.created_at, locale)} />
                <DescriptionItem label={t("platform.queue.sentAt")} value={item.sent_at ? formatDateTime(item.sent_at, locale) : null} emptyLabel="—" />
                <DescriptionItem label={t("platform.queue.nextAttempt")} value={item.next_attempt_at ? formatDateTime(item.next_attempt_at, locale) : null} emptyLabel="—" />
                <DescriptionItem label={t("platform.queue.httpStatus")} value={item.last_http_status !== null ? String(item.last_http_status) : null} dir="ltr" emptyLabel="—" />
              </DescriptionList>
              {item.status === "skipped" && <p className="type-body-sm text-warning">{t("platform.queue.skippedHint")}</p>}
              {item.last_error && (
                <section className="space-y-1">
                  <h3 className="type-caption font-semibold text-danger">{t("platform.queue.lastError")}</h3>
                  <JsonBlock value={item.last_error} />
                </section>
              )}
              <section className="space-y-1">
                <h3 className="type-caption font-semibold text-fg-secondary">{t("platform.queue.payload")}</h3>
                <JsonBlock value={item.payload} />
              </section>
              {item.last_response !== null && item.last_response !== undefined && (
                <section className="space-y-1">
                  <h3 className="type-caption font-semibold text-fg-secondary">{t("platform.queue.lastResponse")}</h3>
                  <JsonBlock value={item.last_response} />
                </section>
              )}
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

export function QueueTab({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const lookups = usePlatformLookups();
  const actionLabel = useActionLabel();
  const errorToast = useErrorToast();
  const run = useQueueAction();
  const stats = useQueueStats();
  const [status, setStatus] = useState<QueueStatus | undefined>(undefined);
  const [providerId, setProviderId] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState<QueueItem | null>(null);
  const query = useQueue({ providerId: providerId || undefined, status, action: action || undefined, page, limit: PAGE_SIZE });
  const rows = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const retry = (item: QueueItem) => {
    run
      .mutateAsync({ id: item.id, action: "retry" })
      .then(() => toast.success(t("platform.queue.retried")))
      .catch(errorToast);
  };

  const menuFor = (item: QueueItem): RowActionItem[] => {
    const items: RowActionItem[] = [{ id: "view", label: t("platform.queue.details"), icon: <Eye />, onSelect: () => setViewing(item.id) }];

    if (canManage && canRetry(item.status)) items.push({ id: "retry", label: t("platform.queue.retry"), icon: <RotateCcw />, onSelect: () => retry(item) });
    if (canManage && canDiscard(item.status)) items.push({ id: "discard", label: t("platform.queue.discard"), icon: <Trash2 />, destructive: true, separatorBefore: true, onSelect: () => setDiscarding(item) });

    return items;
  };

  const columns: DataTableColumnDef<QueueItem>[] = [
    {
      id: "when",
      header: t("platform.queue.createdAt"),
      cell: ({ row }) => <bdi className="type-body-sm text-fg-secondary">{formatDateTime(row.original.created_at, locale)}</bdi>,
    },
    {
      id: "provider",
      header: t("platform.queue.columns.provider"),
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-medium text-fg">{lookups.providerName(row.original.provider_id, row.original.provider_name)}</p>
          {row.original.branch_id && <p className="type-caption text-fg-muted">{lookups.branchName(row.original.branch_id, row.original.branch_name)}</p>}
        </div>
      ),
    },
    { id: "action", header: t("platform.queue.columns.action"), cell: ({ row }) => actionLabel(row.original.action) },
    {
      id: "order",
      header: t("platform.queue.columns.order"),
      cell: ({ row }) => (row.original.external_order_id ? <bdi dir="ltr" className="font-mono type-caption">{row.original.external_order_id}</bdi> : <span className="text-fg-muted">—</span>),
    },
    {
      id: "status",
      header: t("platform.queue.columns.status"),
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <StatusBadge status={QUEUE_TONE[row.original.status]}>{t(`platform.queue.status.${row.original.status}`)}</StatusBadge>
          {row.original.last_error && <p className="line-clamp-1 max-w-56 type-caption text-danger">{row.original.last_error}</p>}
        </div>
      ),
    },
    { id: "attempts", header: t("platform.queue.columns.attempts"), cell: ({ row }) => <bdi>{row.original.attempts}</bdi> },
    {
      id: "actions",
      header: () => <span className="sr-only">{t("common.actions")}</span>,
      cell: ({ row }) => <RowActionsMenu label={t("platform.queue.actionsFor")} dir={i18n.dir()} items={menuFor(row.original)} />,
    },
  ];

  const counts = stats.data;

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("platform.queue.intro")}</p>

      <div role="group" aria-label={t("platform.queue.columns.status")} className="flex flex-wrap gap-2">
        <ChoiceChip
          selected={!status}
          onClick={() => {
            setStatus(undefined);
            setPage(1);
          }}
        >
          {t("platform.queue.allStatuses")}
        </ChoiceChip>
        {QUEUE_STATUSES.map((value) => (
          <ChoiceChip
            key={value}
            selected={status === value}
            count={value === "dead_letter" ? undefined : counts?.[value]}
            onClick={() => {
              setStatus(status === value ? undefined : value);
              setPage(1);
            }}
          >
            {t(`platform.queue.status.${value}`)}
            {value === "dead_letter" && (counts?.dead_letter ?? 0) > 0 && (
              <Badge variant="danger" className="ms-1.5">
                {counts?.dead_letter}
              </Badge>
            )}
          </ChoiceChip>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <FormField id="queue-provider" label={t("platform.common.provider")}>
          <Select
            aria-label={t("platform.common.provider")}
            dir={i18n.dir()}
            value={providerId || "all"}
            onValueChange={(value) => {
              setProviderId(value === "all" ? "" : value);
              setPage(1);
            }}
            options={[{ value: "all", label: t("platform.common.allProviders") }, ...lookups.providers.map((provider) => ({ value: provider.id, label: provider.name }))]}
          />
        </FormField>
        <FormField id="queue-action" label={t("platform.queue.columns.action")}>
          <Select
            aria-label={t("platform.queue.columns.action")}
            dir={i18n.dir()}
            value={action || "all"}
            onValueChange={(value) => {
              setAction(value === "all" ? "" : value);
              setPage(1);
            }}
            options={[{ value: "all", label: t("platform.queue.allActions") }, ...QUEUE_ACTIONS.map((code) => ({ value: code, label: actionLabel(code) }))]}
          />
        </FormField>
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : query.isError ? (
        <ErrorState
          title={t("platform.queue.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("common.retry")}
        />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Send aria-hidden="true" className="size-6" />} title={t("platform.queue.empty")} description={t("platform.queue.emptyHint")} />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface">
          <div className="hidden md:block">
            <DataTable data={rows} columns={columns} enableSorting={false} className="rounded-none border-0" />
          </div>
          <ul className="divide-y divide-table-divider md:hidden">
            {rows.map((item) => (
              <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold text-fg">
                    {actionLabel(item.action)} · {lookups.providerName(item.provider_id, item.provider_name)}
                  </p>
                  {item.external_order_id && (
                    <bdi dir="ltr" className="block font-mono type-caption text-fg-muted">
                      {item.external_order_id}
                    </bdi>
                  )}
                  <StatusBadge status={QUEUE_TONE[item.status]}>{t(`platform.queue.status.${item.status}`)}</StatusBadge>
                  <p className="type-caption text-fg-muted">{formatDateTime(item.created_at, locale)}</p>
                </div>
                <RowActionsMenu label={t("platform.queue.actionsFor")} dir={i18n.dir()} items={menuFor(item)} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {pageCount > 1 && <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />}

      {viewing && <QueueDetailSheet id={viewing} onOpenChange={(open) => !open && setViewing(null)} />}
      {discarding && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDiscarding(null)}
          title={t("platform.queue.discardTitle")}
          description={t("platform.queue.discardHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("platform.queue.discard")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await run.mutateAsync({ id: discarding.id, action: "discard" });
            toast.success(t("platform.queue.discarded"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}
