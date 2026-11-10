import {
  useState,
} from "react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../../lib/money";

import {
  validPromiseMinutes,
} from "./orders-logic";

import {
  useAdjustPromise,
  useAssign,
  useCandidates,
  useChangeAddress,
  useDecide,
  useFailOrder,
  useForceStatus,
  useTransition,
} from "./orders.queries";

import {
  FAIL_DECISIONS,
  FAIL_REASONS,
  ORDER_STATUSES,
  type DeliveryOrder,
  type FailDecision,
  type OrderStatus,
} from "./orders.types";

import {
  AddressSearch,
  type PickedLocation,
} from "./order-ui";

/*
 * ==========================================
 * DELIVERY ORDER — action dialogs (D1 §2–§3)
 * ==========================================
 */
interface DialogProps {
  order: DeliveryOrder;
  onOpenChange: (open: boolean) => void;
}

/*
 * Cancel / reject: a reason is required.
 */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  destructive = true,
  onSubmit,
  onOpenChange,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onSubmit: (reason: string) => Promise<void>;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const [reason, setReason] = useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      cancelLabel={t("common.cancel")}
      confirmLabel={confirmLabel}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant={destructive ? "destructive" : "primary"}
      confirmDisabled={!reason.trim()}
      onConfirm={() => onSubmit(reason.trim())}
      onConfirmError={errorToast}
    >
      <FormField
        id="dlv-reason"
        label={t("orders.actions.reason")}
        required
      >
        <Textarea
          id="dlv-reason"
          rows={2}
          maxLength={300}
          autoFocus
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}

/*
 * One step forward. Delivering a cash order
 * records the cash collected.
 */
export function TransitionDialog({
  order,
  to,
  onOpenChange,
}: DialogProps & {
  to: OrderStatus;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const errorToast = useErrorToast();
  const run = useTransition();
  const cashDue = to === "delivered" && Number(order.cashToCollect ?? 0) > 0;
  const [cash, setCash] = useState(cashDue ? (order.cashToCollect ?? "") : "");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("orders.actions.moveTitle", { number: order.orderNo, status: t(`orders.status.${to}`) })}
      description={cashDue ? t("orders.actions.cashHint", { amount: money.format(order.cashToCollect) }) : t("orders.actions.moveHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(`orders.next.${to}`)}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={cashDue && !/^\d+([.,]\d{1,4})?$/.test(cash.trim())}
      onConfirm={async () => {
        await run.mutateAsync({ id: order.id, to, cash: cashDue ? cash.trim().replace(",", ".") : undefined });
        toast.success(t("orders.actions.moved", { number: order.orderNo, status: t(`orders.status.${to}`) }));
      }}
      /*
       * D2 §6: delivering without the branch's
       * proof → MAP_POD_REQUIRED (the toast says
       * it; the proof card shows what's missing).
       */
      onConfirmError={errorToast}
    >
      {cashDue ? (
        <FormField
          id="dlv-cash"
          label={t("orders.actions.cashCollected")}
          required
        >
          <Input
            id="dlv-cash"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            value={cash}
            onChange={(event) => setCash(event.target.value)}
          />
        </FormField>
      ) : undefined}
    </ConfirmDialog>
  );
}

export function FailDialog({
  order,
  onOpenChange,
}: DialogProps) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const run = useFailOrder();
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  const needsNote = reason === "other";

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("orders.actions.failTitle", { number: order.orderNo })}
      description={t("orders.actions.failHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("orders.actions.fail")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="destructive"
      confirmDisabled={!reason || (needsNote && !note.trim())}
      onConfirm={async () => {
        await run.mutateAsync({ id: order.id, reasonCode: reason, note: note.trim() || undefined });
        toast.success(t("orders.actions.failed", { number: order.orderNo }));
      }}
      onConfirmError={errorToast}
    >
      <div className="space-y-3">
        <FormField
          id="dlv-fail-reason"
          label={t("orders.actions.failReason")}
          required
        >
          <Select
            aria-label={t("orders.actions.failReason")}
            dir={i18n.dir()}
            value={reason}
            onValueChange={setReason}
            placeholder={t("orders.actions.pickReason")}
            options={FAIL_REASONS.map((value) => ({ value, label: t(`orders.failReasons.${value}`) }))}
          />
        </FormField>
        <FormField
          id="dlv-fail-note"
          label={t("orders.actions.note")}
          required={needsNote}
        >
          <Textarea
            id="dlv-fail-note"
            rows={2}
            maxLength={300}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

/*
 * After a failed attempt: try again, bring
 * it back, or cancel (DLV_MAX_ATTEMPTS_REACHED
 * when retries are used up).
 */
export function DecideDialog({
  order,
  onOpenChange,
}: DialogProps) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const run = useDecide();
  const [decision, setDecision] = useState<FailDecision>("retry");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("orders.actions.decideTitle", { number: order.orderNo })}
      description={t("orders.actions.decideHint", { count: order.attempts })}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("orders.actions.decide")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant={decision === "cancel" ? "destructive" : "primary"}
      onConfirm={async () => {
        await run.mutateAsync({ id: order.id, decision });
        toast.success(t(`orders.decisions.${decision}Done`, { number: order.orderNo }));
      }}
      onConfirmError={errorToast}
    >
      <SegmentedControl
        aria-label={t("orders.actions.decide")}
        dir={i18n.dir()}
        value={decision}
        onValueChange={(value) => setDecision(value as FailDecision)}
        options={FAIL_DECISIONS.map((value) => ({ value, label: t(`orders.decisions.${value}`) }))}
      />
    </ConfirmDialog>
  );
}

export function PromiseDialog({
  order,
  onOpenChange,
}: DialogProps) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const run = useAdjustPromise();
  const [minutes, setMinutes] = useState("10");
  const [reason, setReason] = useState("");
  const valid = validPromiseMinutes(minutes);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("orders.actions.promiseTitle", { number: order.orderNo })}
      description={t("orders.actions.promiseHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("orders.actions.promise")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={valid === null || !reason.trim()}
      onConfirm={async () => {
        await run.mutateAsync({ id: order.id, minutes: valid ?? 0, reason: reason.trim() });
        toast.success(t("orders.actions.promiseDone", { number: order.orderNo }));
      }}
      onConfirmError={errorToast}
    >
      <div className="space-y-3">
        <FormField
          id="dlv-promise-minutes"
          label={t("orders.actions.addMinutes")}
          description={t("orders.actions.addMinutesHint")}
          required
        >
          <Input
            id="dlv-promise-minutes"
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          />
        </FormField>
        <FormField
          id="dlv-promise-reason"
          label={t("orders.actions.reason")}
          required
        >
          <Input
            id="dlv-promise-reason"
            autoComplete="off"
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

/*
 * Supervisor override (delivery.status.force).
 */
export function ForceDialog({
  order,
  onOpenChange,
}: DialogProps) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const run = useForceStatus();
  const [to, setTo] = useState<string>("");
  const [reason, setReason] = useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("orders.actions.forceTitle", { number: order.orderNo })}
      description={t("orders.actions.forceHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("orders.actions.force")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="destructive"
      confirmDisabled={!to || !reason.trim()}
      onConfirm={async () => {
        await run.mutateAsync({ id: order.id, to: to as OrderStatus, reason: reason.trim() });
        toast.success(t("orders.actions.moved", { number: order.orderNo, status: t(`orders.status.${to}`) }));
      }}
      onConfirmError={errorToast}
    >
      <div className="space-y-3">
        <FormField
          id="dlv-force-status"
          label={t("orders.actions.newStatus")}
          required
        >
          <Select
            aria-label={t("orders.actions.newStatus")}
            dir={i18n.dir()}
            value={to}
            onValueChange={setTo}
            placeholder={t("orders.actions.pickStatus")}
            options={ORDER_STATUSES.filter((status) => status !== order.status).map((status) => ({ value: status, label: t(`orders.status.${status}`) }))}
          />
        </FormField>
        <FormField
          id="dlv-force-reason"
          label={t("orders.actions.reason")}
          required
        >
          <Textarea
            id="dlv-force-reason"
            rows={2}
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

/*
 * The drivers the server suggests for this
 * order (closest / least busy first).
 */
export function AssignDialog({
  order,
  onOpenChange,
}: DialogProps) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const candidates = useCandidates(order.id);
  const run = useAssign();
  const [driverId, setDriverId] = useState("");
  const list = candidates.data ?? [];

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("dispatch.assignTitle", { number: order.orderNo })}
      description={t("dispatch.assignHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("dispatch.assign")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={!driverId}
      onConfirm={async () => {
        await run.mutateAsync({ orderId: order.id, driverId });
        toast.success(t("dispatch.assigned", { number: order.orderNo, name: list.find((row) => row.driverId === driverId)?.name ?? "" }));
      }}
      onConfirmError={errorToast}
    >
      {candidates.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : list.length === 0 ? (
        <EmptyState title={t("dispatch.noCandidates")} />
      ) : (
        <ul
          role="radiogroup"
          aria-label={t("dispatch.candidates")}
          className="max-h-72 divide-y divide-border overflow-y-auto rounded-card border border-border"
        >
          {list.map((row) => {
            const full = row.capacity !== null && row.activeOrders !== null && row.activeOrders >= row.capacity;

            return (
              <li key={row.driverId}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={driverId === row.driverId}
                  disabled={full}
                  onClick={() => setDriverId(row.driverId)}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-start type-body-sm transition-colors hover:bg-surface-muted disabled:opacity-50 ${driverId === row.driverId ? "bg-surface-muted font-semibold" : ""}`}
                >
                  <span className="text-fg">{row.name}</span>
                  <span className="type-caption text-fg-muted">
                    {[
                      row.distanceKm !== null ? t("dispatch.km", { value: row.distanceKm.toFixed(1) }) : null,
                      row.etaMinutes !== null ? t("dispatch.minutes", { count: Math.round(row.etaMinutes) }) : null,
                      row.activeOrders !== null ? t("dispatch.load", { active: row.activeOrders, max: row.capacity ?? "—" }) : null,
                      full ? t("dispatch.full") : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </ConfirmDialog>
  );
}

/*
 * PATCH orders/:id/address. On the road it
 * needs delivery.address.change_late
 * (DLV_ADDRESS_LOCKED otherwise); the new
 * address must be placeable on the map.
 */
export function AddressDialog({
  order,
  onOpenChange,
}: DialogProps) {
  const { t } = useTranslation("restaurant/delivery");
  const { t: te } = useTranslation("errors");
  const errorToast = useErrorToast();
  const run = useChangeAddress();
  const [picked, setPicked] = useState<PickedLocation | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("orders.actions.addressTitle", { number: order.orderNo })}
      description={order.address?.line1 ? t("orders.actions.addressNow", { address: order.address.line1 }) : t("orders.actions.addressHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("common.save")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={!picked}
      onConfirm={async () => {
        if (!picked) return;

        setProblem(null);
        await run.mutateAsync({ id: order.id, address: { line1: picked.line1, ...(picked.area ? { area: picked.area } : {}), lat: picked.lat, lng: picked.lng } });
        toast.success(t("orders.actions.addressDone", { number: order.orderNo }));
      }}
      onConfirmError={(error) => {
        const code = toApiError(error).code;

        if (code === "MAP_ADDRESS_NOT_GEOCODABLE" || code === "DLV_ADDRESS_OUT_OF_ZONE") {
          setProblem(te(`server.${code}`));

          return;
        }

        errorToast(error);
      }}
    >
      <div className="space-y-3">
        <AddressSearch
          id="dlv-change-address"
          picked={picked}
          onPick={(location) => {
            setPicked(location);
            setProblem(null);
          }}
          error={problem ?? undefined}
        />
        {problem && (
          <InfoBanner
            tone="danger"
            title={t("orders.address.notGeocodable")}
            description={t("orders.address.notGeocodableHint")}
          />
        )}
      </div>
    </ConfirmDialog>
  );
}
