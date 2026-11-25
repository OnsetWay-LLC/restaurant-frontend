import {
  useState,
} from "react";

import {
  Ban,
  CircleCheck,
  CreditCard,
  MonitorSmartphone,
  RotateCw,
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
  IconButton,
  Select,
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
  BranchSelect,
  ReasonSheet,
} from "../pos/pos-ui";

import {
  usePageBranch,
} from "./dining-common";

import {
  canCancelKioskOrder,
  canResolveRefund,
  canRetryRefund,
  KIOSK_STATUSES,
  KSK,
  needsAttention,
  REFUND_FILTERS,
  useCancelKioskOrder,
  useKioskOrders,
  useRefundResolved,
  useRefundRetry,
  type KioskOrderRow,
} from "./kiosk-common";

const STATUS_TONE = {
  awaiting_payment: "warning",
  confirmed: "success",
  payment_declined: "danger",
  cancelled: "neutral",
} as const;

function money(amount: string, currency: string, language: string): string {
  const value = Number(amount);

  try {
    return new Intl.NumberFormat(language, { style: "currency", currency: currency || "JOD" }).format(value);
  } catch {
    return amount;
  }
}

/*
 * ==========================================
 * KIOSK ORDERS — /dining/kiosk-orders
 * (Q1 §4.5, X1 §14–§16)
 * ==========================================
 *
 * Orders made on the kiosks: waiting for the
 * card or the counter, paid, declined, cancelled.
 * Flags what needs the manager: a card taken
 * but the kitchen or payment record failed, and
 * a late card approval on a cancelled order that
 * needs a refund.
 */
export function KioskOrdersPage() {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const canManage = useCan(KSK.manage);
  const [branchId, setBranchId] = usePageBranch();
  const [status, setStatus] = useState("all");
  const [refund, setRefund] = useState("all");
  const query = useKioskOrders({ branch_id: branchId, ...(status !== "all" ? { status } : {}), ...(refund !== "all" ? { refund_status: refund } : {}), limit: 100 });
  const cancel = useCancelKioskOrder();
  const retry = useRefundRetry();
  const resolve = useRefundResolved();
  const [cancelling, setCancelling] = useState<KioskOrderRow | null>(null);
  const [resolving, setResolving] = useState<KioskOrderRow | null>(null);
  const rows = query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("kioskOrders.title")}
        description={t("kioskOrders.description")}
        total={rows.length}
        primaryAction={
          /*
           * Development only: the Gateway's card
           * reader simulator (approve / decline a
           * kiosk card payment by hand).
           */
          import.meta.env.DEV ? (
            <Button variant="outline" onClick={() => window.open("/__mock/card", "_blank", "noopener")}>
              <CreditCard aria-hidden="true" className="size-4" />
              {t("kioskOrders.cardSimulator")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <BranchSelect value={branchId} onChange={setBranchId} />
            <div className="w-full sm:max-w-[12rem]">
              <Select
                aria-label={t("kioskOrders.status")}
                dir={i18n.dir()}
                value={status}
                onValueChange={setStatus}
                options={[{ value: "all", label: t("kioskOrders.allStatuses") }, ...KIOSK_STATUSES.map((value) => ({ value, label: t(`kioskOrders.statuses.${value}`) }))]}
              />
            </div>
            <div className="w-full sm:max-w-[14rem]">
              <Select
                aria-label={t("kioskOrders.refund")}
                dir={i18n.dir()}
                value={refund}
                onValueChange={setRefund}
                options={[{ value: "all", label: t("kioskOrders.allRefunds") }, ...REFUND_FILTERS.map((value) => ({ value, label: t(`kioskOrders.refunds.${value}`) }))]}
              />
            </div>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={status !== "all" || refund !== "all"}
        onClearFilters={() => {
          setStatus("all");
          setRefund("all");
        }}
        isEmpty={rows.length === 0}
        empty={{ icon: <MonitorSmartphone aria-hidden="true" className="size-6" />, title: t("kioskOrders.empty"), description: t("kioskOrders.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("kioskOrders.number")}</TableHead>
                <TableHead>{t("kioskOrders.when")}</TableHead>
                <TableHead>{t("kioskOrders.payment")}</TableHead>
                <TableHead>{t("kioskOrders.total")}</TableHead>
                <TableHead>{t("kioskOrders.status")}</TableHead>
                {canManage && <TableHead>{t("common.actions")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const attention = needsAttention(row);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="font-semibold text-fg tabular-nums">{row.order_no}</span>
                      <p className="type-caption text-fg-secondary">
                        {t(`kioskOrders.types.${row.order_type}`)}
                        {row.name && <> · <bdi>{row.name}</bdi></>}
                      </p>
                    </TableCell>
                    <TableCell>{formatDateTime(row.created_at, language)}</TableCell>
                    <TableCell>
                      {t(`kioskOrders.pay.${row.payment}`)}
                      {row.attempts > 1 && <p className="type-caption text-fg-secondary">{t("kioskOrders.attempts", { count: row.attempts })}</p>}
                    </TableCell>
                    <TableCell><bdi dir="ltr" className="tabular-nums">{money(row.total, row.currency_code, language)}</bdi></TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant={STATUS_TONE[row.status] ?? "neutral"}>{t(`kioskOrders.statuses.${row.status}`)}</Badge>
                        {row.status === "payment_declined" && row.decline_reason && <span className="type-caption text-fg-secondary"><bdi>{row.decline_reason}</bdi></span>}
                        {attention === "pos_error" && (
                          <span className="flex items-center gap-1 type-caption text-danger">
                            <TriangleAlert aria-hidden="true" className="size-3.5" />
                            {t("kioskOrders.posError")}
                          </span>
                        )}
                        {row.refund_status && (
                          <span className={`flex items-center gap-1 type-caption ${attention === "refund" ? "text-danger" : "text-fg-secondary"}`}>
                            {attention === "refund" && <TriangleAlert aria-hidden="true" className="size-3.5" />}
                            {t(`kioskOrders.refunds.${row.refund_status}`)}
                          </span>
                        )}
                        {row.refund_note && <span className="type-caption text-fg-secondary"><bdi>{row.refund_note}</bdi></span>}
                      </div>
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        <span className="flex gap-1">
                          {canCancelKioskOrder(row) && <IconButton variant="ghost" aria-label={t("kioskOrders.cancelNamed", { no: row.order_no })} icon={<Ban />} onClick={() => setCancelling(row)} />}
                          {canRetryRefund(row) && (
                            <IconButton
                              variant="ghost"
                              aria-label={t("kioskOrders.refundRetryNamed", { no: row.order_no })}
                              icon={<RotateCw />}
                              disabled={retry.isPending}
                              onClick={() => {
                                void retry
                                  .mutateAsync(row.id)
                                  .then(() => toast.success(t("kioskOrders.refundRetried")))
                                  .catch(showError);
                              }}
                            />
                          )}
                          {canResolveRefund(row) && <IconButton variant="ghost" aria-label={t("kioskOrders.refundResolveNamed", { no: row.order_no })} icon={<CircleCheck />} onClick={() => setResolving(row)} />}
                        </span>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {cancelling && (
        <ReasonSheet
          title={t("kioskOrders.cancelTitle", { no: cancelling.order_no })}
          description={t("kioskOrders.cancelHint")}
          label={t("kioskOrders.reason")}
          submitLabel={t("kioskOrders.cancel")}
          destructive
          onClose={() => setCancelling(null)}
          onSubmit={async (reason) => {
            await cancel.mutateAsync({ id: cancelling.id, reason });
            toast.success(t("kioskOrders.cancelled"));
          }}
        />
      )}
      {resolving && (
        <ReasonSheet
          title={t("kioskOrders.refundResolveTitle", { no: resolving.order_no })}
          description={t("kioskOrders.refundResolveHint")}
          label={t("kioskOrders.note")}
          submitLabel={t("kioskOrders.refundResolve")}
          onClose={() => setResolving(null)}
          onSubmit={async (note) => {
            await resolve.mutateAsync({ id: resolving.id, note });
            toast.success(t("kioskOrders.refundResolved"));
          }}
        />
      )}
    </>
  );
}
