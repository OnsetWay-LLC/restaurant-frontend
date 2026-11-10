import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  Ban,
  CalendarClock,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Undo2,
  UserCheck,
  UserMinus,
  XCircle,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  DescriptionItem,
  DescriptionList,
  ErrorState,
  FormField,
  Input,
  SectionCard,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Timeline,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../../lib/money";

import {
  DLV_OPS,
  MAP,
} from "../delivery-permissions";

import {
  isTerminal,
  OTP_PATTERN,
  orderActions,
} from "./orders-logic";

import {
  useCancelOrder,
  useCloseTrackingLink,
  useCreateTrackingLink,
  useIssueOtp,
  useOrder,
  useProof,
  useRejectOrder,
  useTrackingLink,
  useUnassign,
  useVerifyOtp,
} from "./orders.queries";

import {
  proofFileUrl,
} from "./order-map.api";

import type {
  DeliveryOrder,
  OrderStatus,
  Proof,
} from "./orders.types";

import {
  AddressDialog,
  AssignDialog,
  DecideDialog,
  FailDialog,
  ForceDialog,
  PromiseDialog,
  ReasonDialog,
  TransitionDialog,
} from "./order-dialogs";

import {
  OrderStatusBadge,
  SlaBadge,
} from "./order-ui";

/*
 * ==========================================
 * ONE DELIVERY ORDER (D1 §2–§3 + D2 §5–§6)
 * ==========================================
 *
 * Status, promise, money, driver, history and
 * attempts; the next step and the other
 * actions the user may take; the customer's
 * tracking link and the proof of delivery.
 */
type Dialog =
  | { kind: "move"; to: OrderStatus }
  | { kind: "fail" | "decide" | "cancel" | "promise" | "force" | "assign" | "unassign" | "reject" | "address" };

export function OrderDetailSheet({
  orderId,
  onOpenChange,
}: {
  orderId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const query = useOrder(orderId);
  const errorToast = useErrorToast();
  const cancel = useCancelOrder();
  const reject = useRejectOrder();
  const unassign = useUnassign();
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const can = {
    manage: useCan(DLV_OPS.orderManage),
    force: useCan(DLV_OPS.statusForce),
    promise: useCan(DLV_OPS.promiseAdjust),
    assign: useCan(DLV_OPS.dispatchAssign),
    lateAddress: useCan(DLV_OPS.addressChangeLate),
  };
  const canLink = useCan(MAP.trackingLinkManage);
  const canProof = useCan(MAP.podView);

  const order = query.data;
  const close = () => setDialog(null);

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="lg"
        title={order ? t("orders.detail.title", { number: order.orderNo }) : t("orders.detail.loading")}
        closeLabel={t("common.close")}
      >
        <SheetBody className="space-y-5">
          {query.isPending ? (
            <Skeleton className="h-64 w-full" />
          ) : query.isError || !order ? (
            <ErrorState
              title={t("orders.detail.error")}
              onRetry={() => {
                void query.refetch();
              }}
              retryLabel={t("common.retry")}
            />
          ) : (
            <OrderBody
              order={order}
              actions={orderActions(order, can)}
              onDialog={setDialog}
              canLink={canLink}
              canProof={canProof}
              money={money.format}
              locale={locale}
            />
          )}
        </SheetBody>
      </SheetContent>

      {order && dialog?.kind === "move" && (
        <TransitionDialog
          order={order}
          to={dialog.to}
          onOpenChange={(open) => !open && close()}
        />
      )}
      {order && dialog?.kind === "fail" && (
        <FailDialog
          order={order}
          onOpenChange={(open) => !open && close()}
        />
      )}
      {order && dialog?.kind === "decide" && (
        <DecideDialog
          order={order}
          onOpenChange={(open) => !open && close()}
        />
      )}
      {order && dialog?.kind === "promise" && (
        <PromiseDialog
          order={order}
          onOpenChange={(open) => !open && close()}
        />
      )}
      {order && dialog?.kind === "force" && (
        <ForceDialog
          order={order}
          onOpenChange={(open) => !open && close()}
        />
      )}
      {order && dialog?.kind === "assign" && (
        <AssignDialog
          order={order}
          onOpenChange={(open) => !open && close()}
        />
      )}
      {order && dialog?.kind === "address" && (
        <AddressDialog
          order={order}
          onOpenChange={(open) => !open && close()}
        />
      )}
      {order && dialog?.kind === "cancel" && (
        <ReasonDialog
          title={t("orders.actions.cancelTitle", { number: order.orderNo })}
          description={t("orders.actions.cancelHint")}
          confirmLabel={t("orders.actions.cancel")}
          onOpenChange={(open) => !open && close()}
          onSubmit={async (reason) => {
            await cancel.mutateAsync({ id: order.id, reason });
            toast.success(t("orders.actions.cancelled", { number: order.orderNo }));
          }}
        />
      )}
      {order && dialog?.kind === "reject" && (
        <ReasonDialog
          title={t("dispatch.rejectTitle", { number: order.orderNo })}
          description={t("dispatch.rejectHint")}
          confirmLabel={t("dispatch.reject")}
          onOpenChange={(open) => !open && close()}
          onSubmit={async (reason) => {
            await reject.mutateAsync({ orderId: order.id, reason });
            toast.success(t("dispatch.rejected", { number: order.orderNo }));
          }}
        />
      )}
      {order && dialog?.kind === "unassign" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && close()}
          title={t("dispatch.unassignTitle", { number: order.orderNo })}
          description={t("dispatch.unassignHint", { name: order.driver?.name ?? "" })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("dispatch.unassign")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await unassign.mutateAsync(order.id);
            toast.success(t("dispatch.unassigned", { number: order.orderNo }));
          }}
          onConfirmError={errorToast}
        />
      )}
    </Sheet>
  );
}

function OrderBody({
  order,
  actions,
  onDialog,
  canLink,
  canProof,
  money,
  locale,
}: {
  order: DeliveryOrder;
  actions: ReturnType<typeof orderActions>;
  onDialog: (dialog: Dialog) => void;
  canLink: boolean;
  canProof: boolean;
  money: (value: string | null) => string;
  locale: string;
}) {
  const { t } = useTranslation("restaurant/delivery");

  const extra: { key: string; label: string; icon: ReactNode; dialog: Dialog; destructive?: boolean }[] = [];

  if (actions.assign) extra.push({ key: "assign", label: t("dispatch.assign"), icon: <UserCheck />, dialog: { kind: "assign" } });
  if (actions.unassign) extra.push({ key: "unassign", label: t("dispatch.unassign"), icon: <UserMinus />, dialog: { kind: "unassign" } });
  if (actions.reject) extra.push({ key: "reject", label: t("dispatch.reject"), icon: <Undo2 />, dialog: { kind: "reject" } });
  if (actions.fail) extra.push({ key: "fail", label: t("orders.actions.fail"), icon: <XCircle />, dialog: { kind: "fail" }, destructive: true });
  if (actions.decide) extra.push({ key: "decide", label: t("orders.actions.decide"), icon: <Undo2 />, dialog: { kind: "decide" } });
  if (actions.adjustPromise) extra.push({ key: "promise", label: t("orders.actions.promise"), icon: <CalendarClock />, dialog: { kind: "promise" } });
  if (actions.changeAddress) extra.push({ key: "address", label: t("orders.actions.address"), icon: <MapPin />, dialog: { kind: "address" } });
  if (actions.force) extra.push({ key: "force", label: t("orders.actions.force"), icon: <ShieldAlert />, dialog: { kind: "force" } });
  if (actions.cancel) extra.push({ key: "cancel", label: t("orders.actions.cancel"), icon: <Ban />, dialog: { kind: "cancel" }, destructive: true });

  const promiseMoved = order.originalPromisedAt && order.promisedAt && order.originalPromisedAt !== order.promisedAt;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <OrderStatusBadge status={order.status} />
        <SlaBadge sla={order.sla} />
        {order.attempts > 1 && <Badge variant="warning">{t("orders.attempts", { count: order.attempts })}</Badge>}
      </div>

      {(actions.transitions.length > 0 || extra.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {actions.transitions.map((to) => (
            <Button
              key={to}
              onClick={() => onDialog({ kind: "move", to })}
            >
              {t(`orders.next.${to}`)}
            </Button>
          ))}
          {extra.map((item) => (
            <Button
              key={item.key}
              variant={item.destructive ? "destructive-outline" : "outline"}
              onClick={() => onDialog(item.dialog)}
            >
              <span
                aria-hidden="true"
                className="[&>svg]:size-4"
              >
                {item.icon}
              </span>
              {item.label}
            </Button>
          ))}
        </div>
      )}

      <DescriptionList>
        <DescriptionItem
          label={t("orders.fields.recipient")}
          value={
            <span>
              {order.recipientName}{" "}
              <bdi
                dir="ltr"
                className="text-fg-muted"
              >
                {order.recipientPhone}
              </bdi>
            </span>
          }
        />
        <DescriptionItem
          label={t("orders.fields.address")}
          value={<bdi>{[order.address?.line1, order.address?.area].filter(Boolean).join("، ") || "—"}</bdi>}
        />
        {order.branchName && (
          <DescriptionItem
            label={t("orders.fields.branch")}
            value={order.branchName}
          />
        )}
        <DescriptionItem
          label={t("orders.fields.promisedAt")}
          value={
            order.promisedAt ? (
              <span>
                <bdi>{formatDateTime(order.promisedAt, locale)}</bdi>
                {promiseMoved && (
                  <span className="block type-caption text-fg-muted">
                    {t("orders.fields.originalPromise")} <bdi>{formatDateTime(order.originalPromisedAt ?? "", locale)}</bdi>
                  </span>
                )}
              </span>
            ) : (
              "—"
            )
          }
        />
        <DescriptionItem
          label={t("orders.fields.driver")}
          value={order.driver?.name || t("orders.noDriver")}
        />
        <DescriptionItem
          label={t("orders.fields.subtotal")}
          value={<bdi dir="ltr">{money(order.subtotal)}</bdi>}
        />
        <DescriptionItem
          label={t("orders.fields.deliveryFee")}
          value={<bdi dir="ltr">{money(order.deliveryFee)}</bdi>}
        />
        <DescriptionItem
          label={t("orders.fields.cashToCollect")}
          value={<bdi dir="ltr">{money(order.cashToCollect)}</bdi>}
        />
        {order.paymentMode && (
          <DescriptionItem
            label={t("orders.fields.paymentMode")}
            value={t(`orders.payment.${order.paymentMode}`, { defaultValue: t("orders.payment.other") })}
          />
        )}
      </DescriptionList>

      {canLink && order.branchId && (
        <TrackingCard
          order={order}
          locale={locale}
        />
      )}
      {canProof && order.branchId && ["out_for_delivery", "delivered", "picked_up"].includes(order.status) && (
        <ProofCard
          order={order}
          locale={locale}
        />
      )}

      <SectionCard title={t("orders.detail.history")}>
        {order.history.length === 0 ? (
          <p className="type-body-sm text-fg-muted">{t("orders.detail.noHistory")}</p>
        ) : (
          <Timeline
            items={order.history.map((entry) => ({
              key: entry.key,
              time: entry.at ? <bdi>{formatDateTime(entry.at, locale)}</bdi> : "—",
              title: t(`orders.status.${entry.to}`, { defaultValue: t("orders.status.unknown") }),
              meta: [entry.by, entry.reason ? `«${entry.reason}»` : null].filter(Boolean).join(" · ") || undefined,
              tone: entry.to === "delivered" ? "success" : entry.to === "failed_delivery" || entry.to === "cancelled" ? "danger" : "neutral",
            }))}
          />
        )}
      </SectionCard>
    </>
  );
}

/*
 * D2 §5: one public link per order (the same
 * link when asked again). Closing it ends
 * tracking; it also expires on its own an
 * hour after the order ends.
 */
function TrackingCard({
  order,
  locale,
}: {
  order: DeliveryOrder;
  locale: string;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const link = useTrackingLink(order.id);
  const create = useCreateTrackingLink();
  const closeLink = useCloseTrackingLink();
  const value = link.data ?? null;
  const finished = isTerminal(order.status);

  const copy = (url: string) => {
    void navigator.clipboard
      ?.writeText(url)
      .then(() => toast.success(t("orders.tracking.copied")))
      .catch(() => toast.error(t("orders.tracking.copyFailed")));
  };

  return (
    <SectionCard
      title={t("orders.tracking.title")}
      icon={<Link2 aria-hidden="true" />}
    >
      {link.isPending ? (
        <Skeleton className="h-12 w-full" />
      ) : value ? (
        <div className="space-y-2">
          <p className="flex flex-wrap items-center gap-2">
            <bdi
              dir="ltr"
              className="min-w-0 flex-1 truncate rounded-control bg-surface-muted px-2 py-1 font-mono type-caption text-fg"
            >
              {value.url}
            </bdi>
          </p>
          {value.expiresAt && (
            <p className="type-caption text-fg-muted">
              {t("orders.tracking.expires")} <bdi>{formatDateTime(value.expiresAt, locale)}</bdi>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => copy(value.url)}
            >
              <Copy
                aria-hidden="true"
                className="size-4"
              />
              {t("orders.tracking.copy")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => window.open(value.url, "_blank", "noopener,noreferrer")}
            >
              <ExternalLink
                aria-hidden="true"
                className="size-4"
              />
              {t("orders.tracking.open")}
            </Button>
            {finished && (
              <Button
                size="sm"
                variant="ghost"
                disabled={closeLink.isPending}
                onClick={() => {
                  const status = order.status === "delivered" ? "delivered" : order.status === "returned" ? "returned" : "cancelled";

                  closeLink
                    .mutateAsync({ orderId: order.id, status })
                    .then(() => toast.success(t("orders.tracking.closed")))
                    .catch(errorToast);
                }}
              >
                {t("orders.tracking.close")}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="type-body-sm text-fg-muted">{t("orders.tracking.none")}</p>
          {!finished && (
            <Button
              size="sm"
              disabled={create.isPending}
              onClick={() => {
                create
                  .mutateAsync({
                    delivery_order_id: order.id,
                    branch_id: order.branchId ?? "",
                    ...(order.driver?.id ? { driver_id: order.driver.id } : {}),
                    order_ref: order.orderNo,
                    status: order.status,
                    ...(order.address?.lat !== null && order.address?.lat !== undefined && order.address.lng !== null ? { dest_lat: order.address.lat, dest_lng: order.address.lng } : {}),
                  })
                  .then((made) => {
                    toast.success(t("orders.tracking.created"));

                    if (made?.url) copy(made.url);
                  })
                  .catch(errorToast);
              }}
            >
              <Link2
                aria-hidden="true"
                className="size-4"
              />
              {t("orders.tracking.create")}
            </Button>
          )}
        </div>
      )}
    </SectionCard>
  );
}

/*
 * D2 §6: the branch's policy (photo,
 * signature, OTP, any, none), whether it's
 * met, the proofs, and the OTP sent to the
 * customer's phone.
 */
function ProofCard({
  order,
  locale,
}: {
  order: DeliveryOrder;
  locale: string;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const canCapture = useCan(MAP.podCapture);
  const proof = useProof(order.id, order.branchId ?? "");
  const issue = useIssueOtp();
  const verify = useVerifyOtp();
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const status = proof.data?.status;
  const proofs = proof.data?.proofs ?? [];

  return (
    <SectionCard
      title={t("orders.proof.title")}
      icon={status?.satisfied ? <ShieldCheck aria-hidden="true" /> : <ShieldAlert aria-hidden="true" />}
    >
      {proof.isPending ? (
        <Skeleton className="h-12 w-full" />
      ) : proof.isError || !status ? (
        <p className="type-body-sm text-fg-muted">{t("orders.proof.error")}</p>
      ) : (
        <div className="space-y-3">
          <p className="flex flex-wrap items-center gap-2 type-body-sm">
            <span className="text-fg-secondary">{t("orders.proof.policy")}</span>
            <Badge variant="neutral">{t(`orders.proof.policies.${status.policy}`, { defaultValue: t("orders.proof.policies.any") })}</Badge>
            {status.satisfied ? <Badge variant="success">{t("orders.proof.satisfied")}</Badge> : <Badge variant="warning">{t("orders.proof.missing")}</Badge>}
          </p>

          {proofs.length > 0 && (
            <ul className="space-y-2">
              {proofs.map((item) => (
                <ProofRow
                  key={item.id}
                  orderId={order.id}
                  proof={item}
                  locale={locale}
                />
              ))}
            </ul>
          )}

          {canCapture && !status.satisfied && order.status !== "delivered" && (
            <div className="space-y-2 rounded-card border border-border p-3">
              <p className="flex items-center gap-1.5 type-body-sm font-semibold text-fg">
                <KeyRound
                  aria-hidden="true"
                  className="size-4"
                />
                {t("orders.proof.otp")}
              </p>
              <Button
                size="sm"
                variant="outline"
                disabled={issue.isPending}
                onClick={() => {
                  issue
                    .mutateAsync({ delivery_order_id: order.id, branch_id: order.branchId ?? "", phone: order.recipientPhone })
                    .then(() => {
                      setSent(true);
                      toast.success(t("orders.proof.otpSent"));
                    })
                    .catch(errorToast);
                }}
              >
                {sent ? t("orders.proof.otpResend") : t("orders.proof.otpSend")}
              </Button>
              {sent && (
                <>
                  <FormField
                    id="dlv-otp"
                    label={t("orders.proof.otpCode")}
                    description={t("orders.proof.otpHint")}
                  >
                    <Input
                      id="dlv-otp"
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                    />
                  </FormField>
                  <Button
                    size="sm"
                    disabled={!OTP_PATTERN.test(code) || verify.isPending}
                    onClick={() => {
                      verify
                        .mutateAsync({ delivery_order_id: order.id, code })
                        .then(() => {
                          setCode("");
                          toast.success(t("orders.proof.otpVerified"));
                        })
                        .catch(errorToast);
                    }}
                  >
                    {t("orders.proof.otpVerify")}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}

function ProofRow({
  orderId,
  proof,
  locale,
}: {
  orderId: string;
  proof: Proof;
  locale: string;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const [url, setUrl] = useState<string | null>(null);
  const hasFile = proof.kind === "photo" || proof.kind === "signature";

  useEffect(() => {
    if (!hasFile || !proof.id) return;

    let alive = true;
    let made: string | null = null;

    proofFileUrl(orderId, proof.id)
      .then((objectUrl) => {
        made = objectUrl;

        if (alive) setUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => undefined);

    return () => {
      alive = false;

      if (made) URL.revokeObjectURL(made);
    };
  }, [orderId, proof.id, hasFile]);

  return (
    <li className="flex items-center gap-3">
      {url ? (
        <img
          src={url}
          alt={t(`orders.proof.kinds.${proof.kind}`, { defaultValue: t("orders.proof.kinds.photo") })}
          className="size-14 rounded-control border border-border object-cover"
        />
      ) : null}
      <div className="type-body-sm">
        <p className="font-medium text-fg">{t(`orders.proof.kinds.${proof.kind}`, { defaultValue: t("orders.proof.kinds.photo") })}</p>
        <p className="type-caption text-fg-muted">
          {proof.recipientName && <span>{proof.recipientName} · </span>}
          {proof.capturedAt && <bdi>{formatDateTime(proof.capturedAt, locale)}</bdi>}
        </p>
      </div>
    </li>
  );
}
