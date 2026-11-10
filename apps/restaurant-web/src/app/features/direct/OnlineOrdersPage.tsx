import {
  useState,
} from "react";

import {
  Globe,
  Send,
  TriangleAlert,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  BranchSelect,
  Fact,
  ReasonSheet,
} from "../pos/pos-ui";

import {
  canCancelDirect,
  canPush,
  canRejectDirect,
  DIRECT_STATUSES,
  DRC,
  useDirectOrder,
  useDirectOrderAction,
  useDirectOrders,
  type DirectOrder,
} from "./direct-common";

const LIMIT = 50;

const STATUS_TONE: Record<string, "info" | "success" | "neutral" | "danger" | "warning"> = {
  awaiting_payment: "warning",
  received: "info",
  accepted: "info",
  preparing: "info",
  ready: "success",
  completed: "neutral",
  cancelled: "neutral",
  rejected: "danger",
  payment_failed: "danger",
};

function money(amount: string | undefined, currency: string, language: string): string {
  if (amount === undefined) return "—";

  try {
    return new Intl.NumberFormat(language, { style: "currency", currency: currency || "JOD" }).format(Number(amount));
  } catch {
    return amount;
  }
}

function OrderSheet({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const canManage = useCan(DRC.orderManage);
  const query = useDirectOrder(id);
  const act = useDirectOrderAction();
  const [asking, setAsking] = useState<"cancel" | "reject" | null>(null);
  const order = query.data;
  const address = order?.delivery_address;

  return (
    <>
      <Sheet open onOpenChange={(value) => !value && onClose()}>
        <SheetContent size="md" title={order ? t("online.orderTitle", { no: order.order_no }) : t("online.order")} closeLabel={t("common.close")}>
          <SheetBody className="space-y-5">
            {!order ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <Badge variant={STATUS_TONE[order.status] ?? "neutral"}>{t(`online.statuses.${order.status}`)}</Badge>
                  <Badge variant="neutral">{t(`online.payments.${order.payment_status}`)}</Badge>
                  {!order.pos_order_id && <Badge variant="warning">{t("online.notInPos")}</Badge>}
                </div>
                {order.pos_error && (
                  <p className="flex items-start gap-2 rounded-card border border-danger/30 bg-danger/10 p-3 type-body-sm text-fg">
                    <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
                    {t("online.posError", { count: order.pos_attempts })}
                  </p>
                )}
                <dl className="grid grid-cols-2 gap-3">
                  <Fact label={t("online.type")} value={t(`online.types.${order.order_type}`)} />
                  <Fact label={t("online.channel")} value={t(`online.channels.${order.channel}`, { defaultValue: t("online.channels.web") })} />
                  <Fact label={t("online.when")} value={formatDateTime(order.created_at, language)} />
                  <Fact label={t("online.scheduled")} value={order.scheduled_for ? formatDateTime(order.scheduled_for, language) : t("online.asap")} />
                  <Fact label={t("online.customer")} value={<bdi>{order.customer_name || order.guest_name || "—"}</bdi>} />
                  <Fact label={t("online.phone")} value={order.guest_phone ? <bdi dir="ltr">{order.guest_phone}</bdi> : "—"} />
                  <Fact label={t("online.paymentMethod")} value={t(`online.methods.${order.payment_method}`)} />
                  <Fact label={t("online.total")} value={<bdi dir="ltr">{money(order.total, order.currency_code, language)}</bdi>} />
                </dl>
                {address?.line1 && (
                  <div className="space-y-1">
                    <p className="type-caption text-fg-secondary">{t("online.address")}</p>
                    <p className="type-body-sm text-fg"><bdi>{[address.line1, address.line2, address.building, address.area, address.city].filter(Boolean).join("، ")}</bdi></p>
                    {address.notes && <p className="type-caption text-fg-secondary"><bdi>{address.notes}</bdi></p>}
                  </div>
                )}
                <ul className="divide-y divide-border rounded-card border border-border">
                  {(order.lines ?? []).map((line, index) => (
                    <li key={line.line_id ?? index} className="flex justify-between gap-3 p-2.5 type-body-sm">
                      <span className="min-w-0">
                        <bdi className="text-fg">{`${Number(line.quantity)} × ${line.names?.[language] || line.name}`}</bdi>
                        {(line.modifiers ?? []).length > 0 && <p className="type-caption text-fg-secondary">{(line.modifiers ?? []).map((modifier) => modifier.name).join("، ")}</p>}
                        {line.notes && <p className="type-caption text-fg-secondary"><bdi>{line.notes}</bdi></p>}
                      </span>
                      <bdi dir="ltr" className="shrink-0 tabular-nums text-fg-secondary">{money(line.line_total, order.currency_code, language)}</bdi>
                    </li>
                  ))}
                </ul>
                {order.notes && <p className="rounded-control bg-surface-muted p-2 type-body-sm text-fg">“<bdi>{order.notes}</bdi>”</p>}
              </>
            )}
          </SheetBody>
          {order && canManage && (canPush(order) || canCancelDirect(order) || canRejectDirect(order)) && (
            <SheetFooter className="flex-col items-stretch sm:flex-row sm:items-center">
              {canRejectDirect(order) && <Button variant="outline" onClick={() => setAsking("reject")}>{t("online.reject")}</Button>}
              {canCancelDirect(order) && <Button variant="outline" onClick={() => setAsking("cancel")}>{t("online.cancel")}</Button>}
              {canPush(order) && (
                <Button
                  isLoading={act.isPending}
                  onClick={() => {
                    void act
                      .mutateAsync({ id: order.id, action: "push" })
                      .then(() => toast.success(t("online.pushed")))
                      .catch(showError);
                  }}
                >
                  <Send aria-hidden="true" className="size-4" />
                  {t("online.push")}
                </Button>
              )}
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>
      {asking && order && (
        <ReasonSheet
          title={t(asking === "cancel" ? "online.cancelTitle" : "online.rejectTitle", { no: order.order_no })}
          description={t(asking === "cancel" ? "online.cancelHint" : "online.rejectHint")}
          label={t("online.reason")}
          submitLabel={t(asking === "cancel" ? "online.cancel" : "online.reject")}
          destructive
          onClose={() => setAsking(null)}
          onSubmit={async (reason) => {
            await act.mutateAsync({ id: order.id, action: asking, reason });
            toast.success(t(asking === "cancel" ? "online.cancelled" : "online.rejected"));
          }}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * ONLINE ORDERS — /dining/online-orders (C1 §7)
 * ==========================================
 *
 * Orders from the restaurant's own website and
 * app. One that didn't reach the POS (no open
 * shift…) is sent again automatically; the
 * staff can also push it by hand.
 */
export function OnlineOrdersPage() {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const [branchId, setBranchId] = usePageBranch();
  const [status, setStatus] = useState("all");
  const [unlinked, setUnlinked] = useState(false);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const query = useDirectOrders({ branch_id: branchId, ...(status !== "all" ? { status } : {}), ...(unlinked ? { unlinked: true } : {}), page, limit: LIMIT });
  const rows: DirectOrder[] = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  return (
    <>
      <ListPageTemplate
        title={t("online.title")}
        description={t("online.description")}
        total={total}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <BranchSelect value={branchId} onChange={(id) => { setBranchId(id); setPage(1); }} />
            <div className="w-full sm:max-w-[12rem]">
              <Select
                aria-label={t("online.status")}
                dir={i18n.dir()}
                value={status}
                onValueChange={(value) => { setStatus(value); setPage(1); }}
                options={[{ value: "all", label: t("online.allStatuses") }, ...DIRECT_STATUSES.map((value) => ({ value, label: t(`online.statuses.${value}`) }))]}
              />
            </div>
            <label className="flex items-center gap-2 type-body-sm text-fg">
              <Switch checked={unlinked} onCheckedChange={(value) => { setUnlinked(value); setPage(1); }} />
              {t("online.onlyNotInPos")}
            </label>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={status !== "all" || unlinked}
        onClearFilters={() => {
          setStatus("all");
          setUnlinked(false);
        }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Globe aria-hidden="true" className="size-6" />, title: t("online.empty"), description: t("online.emptyHint") }}
        pagination={{ page, pageCount: Math.max(1, Math.ceil(total / LIMIT)), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("online.number")}</TableHead>
                <TableHead>{t("online.when")}</TableHead>
                <TableHead>{t("online.type")}</TableHead>
                <TableHead>{t("online.total")}</TableHead>
                <TableHead>{t("online.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} className="cursor-pointer" onClick={() => setOpen(row.id)}>
                  <TableCell>
                    <button type="button" className="font-semibold text-fg tabular-nums hover:underline" onClick={() => setOpen(row.id)}>
                      {row.order_no}
                    </button>
                    {(row.customer_name || row.guest_name) && <p className="type-caption text-fg-secondary"><bdi>{row.customer_name || row.guest_name}</bdi></p>}
                  </TableCell>
                  <TableCell>{formatDateTime(row.created_at, language)}</TableCell>
                  <TableCell>{t(`online.types.${row.order_type}`)}</TableCell>
                  <TableCell><bdi dir="ltr" className="tabular-nums">{money(row.total, row.currency_code, language)}</bdi></TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <Badge variant={STATUS_TONE[row.status] ?? "neutral"}>{t(`online.statuses.${row.status}`)}</Badge>
                      {!row.pos_order_id && canPush(row) && (
                        <span className="flex items-center gap-1 type-caption text-warning">
                          <TriangleAlert aria-hidden="true" className="size-3.5" />
                          {t("online.notInPos")}
                        </span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>
      {open && <OrderSheet id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
