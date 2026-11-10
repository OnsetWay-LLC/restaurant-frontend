import {
  useState,
} from "react";

import {
  AlertTriangle,
  Ban,
  Check,
  PackageOpen,
  Receipt,
  X,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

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
  Checkbox,
  ConfirmDialog,
  DescriptionItem,
  DescriptionList,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  StatusBadge,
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
  DLV_OPS,
  DLV_PLAT,
} from "../delivery-permissions";

import {
  PO_TONE,
  usePoLabels,
} from "./po-labels";

import {
  usePlatformOrder,
  usePoAction,
} from "./po.api";

import {
  CANCEL_PARTIES,
  RETURN_DISPOSITIONS,
  poActions,
  unmappedCodes,
  type CancelParty,
  type PlatformOrder,
  type ReturnDisposition,
} from "./po-logic";

/*
 * ==========================================
 * ONE PLATFORM ORDER (D1 §5, N5 §3, §6)
 * ==========================================
 *
 * Lines, commission, promo share and the
 * expected net payout; the revenue posting
 * and its error; the platform's own last
 * status (display only). Accept / reject /
 * move on / cancel / post revenue, and
 * return the stock of a cancelled order once.
 */
type Pending =
  | { kind: "accept" }
  | { kind: "reject" }
  | { kind: "status"; to: string }
  | { kind: "cancel" }
  | { kind: "post" }
  | { kind: "return" };

export function PlatformOrderSheet({
  orderId,
  onOpenChange,
}: {
  orderId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const labels = usePoLabels();
  const query = usePlatformOrder(orderId);
  const canManage = useCan(DLV_OPS.providerOrderManage);
  const canPlatform = useCan(DLV_PLAT.manage);
  const [pending, setPending] = useState<Pending | null>(null);
  const order = query.data;

  return (
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent size="lg" title={order ? t("platformOrders.sheet.title", { ref: order.orderRef }) : t("platformOrders.sheet.loading")} closeLabel={t("common.close")}>
        <SheetBody>
          {query.isPending ? (
            <Skeleton className="h-64 w-full" />
          ) : query.isError || !order ? (
            <ErrorState title={t("platformOrders.sheet.error")} onRetry={() => void query.refetch()} retryLabel={t("common.retry")} />
          ) : (
            <OrderBody order={order} canManage={canManage} canPlatform={canPlatform} onAction={setPending} money={money.format} locale={locale} labels={labels} />
          )}
        </SheetBody>
      </SheetContent>
      {order && pending && <ActionDialog order={order} pending={pending} onClose={() => setPending(null)} />}
    </Sheet>
  );
}

function OrderBody({
  order,
  canManage,
  canPlatform,
  onAction,
  money,
  locale,
  labels,
}: {
  order: PlatformOrder;
  canManage: boolean;
  canPlatform: boolean;
  onAction: (pending: Pending) => void;
  money: (value: string | null) => string;
  locale: string;
  labels: ReturnType<typeof usePoLabels>;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const can = poActions(order, { manage: canManage, platform: canPlatform });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={PO_TONE[order.status] ?? "inactive"}>{labels.status(order.status)}</StatusBadge>
        {order.platformStatus && (
          <Badge variant="neutral">
            {t("platformOrders.platformSays", { status: labels.status(order.platformStatus) })}
            {order.platformStatusAt && <bdi className="ms-1">{formatDateTime(order.platformStatusAt, locale)}</bdi>}
          </Badge>
        )}
      </div>

      {order.revenuePostError && (
        <InfoBanner tone="danger" icon={<AlertTriangle className="size-4" />} title={t("platformOrders.revenueFailed")} description={order.revenuePostError} />
      )}

      <DescriptionList columns={2}>
        <DescriptionItem label={t("platformOrders.fields.provider")} value={order.providerName} emptyLabel="—" />
        <DescriptionItem label={t("platformOrders.fields.branch")} value={order.branchName} emptyLabel="—" />
        <DescriptionItem label={t("platformOrders.fields.placedAt")} value={order.placedAt ? formatDateTime(order.placedAt, locale) : null} emptyLabel="—" />
        <DescriptionItem label={t("platformOrders.fields.collection")} value={order.collectionMode ? labels.collection(order.collectionMode) : null} emptyLabel="—" />
        <DescriptionItem label={t("platformOrders.fields.promoCode")} value={order.promoCode} dir="ltr" emptyLabel="—" />
        <DescriptionItem label={t("platformOrders.fields.stockEffect")} value={order.stockEffect ? labels.stock(order.stockEffect) : null} emptyLabel="—" />
        <DescriptionItem label={t("platformOrders.fields.revenue")} value={order.revenuePosted ? t("platformOrders.revenuePosted") : t("platformOrders.revenueNotPosted")} />
        {order.cancelReason && <DescriptionItem label={t("platformOrders.fields.cancelReason")} value={`${order.cancelParty ? `${t(`platformOrders.party.${order.cancelParty}`, { defaultValue: "" })} · ` : ""}${order.cancelReason}`} />}
        {order.rejectReason && <DescriptionItem label={t("platformOrders.fields.rejectReason")} value={order.rejectReason} />}
      </DescriptionList>

      <section className="space-y-2">
        <h3 className="type-title-sm text-fg">{t("platformOrders.lines")}</h3>
        <ul className="divide-y divide-border rounded-card border border-border">
          {order.lines.map((line) => (
            <li key={line.key} className="flex items-start justify-between gap-3 px-4 py-2.5">
              <div className="min-w-0">
                <p className="type-body-sm font-medium text-fg">{line.name ?? t("platformOrders.unnamedItem")}</p>
                {!line.mapped && <p className="type-caption text-warning">{t("platformOrders.unmapped")}</p>}
              </div>
              <div className="text-end type-body-sm">
                <p className="text-fg"><bdi>{line.quantity}</bdi> × <bdi>{money(line.unitPrice)}</bdi></p>
                {line.total && <p className="type-caption text-fg-muted"><bdi>{money(line.total)}</bdi></p>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <DescriptionList columns={2}>
        <DescriptionItem label={t("platformOrders.fields.subtotal")} value={money(order.subtotal ?? order.total)} />
        <DescriptionItem label={t("platformOrders.fields.commission")} value={money(order.commissionAmount)} />
        <DescriptionItem label={t("platformOrders.fields.commissionTax")} value={money(order.commissionTax)} />
        <DescriptionItem label={t("platformOrders.fields.promoShare")} value={money(order.promoShare)} />
        <DescriptionItem label={t("platformOrders.fields.netPayout")} value={<span className="font-semibold">{money(order.expectedNetPayout)}</span>} />
      </DescriptionList>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {can.accept && <Button onClick={() => onAction({ kind: "accept" })}><Check className="size-4" />{t("platformOrders.actions.accept")}</Button>}
        {can.reject && <Button variant="outline" onClick={() => onAction({ kind: "reject" })}><X className="size-4" />{t("platformOrders.actions.reject")}</Button>}
        {can.advance.map((to) => (
          <Button key={to} variant="outline" onClick={() => onAction({ kind: "status", to })}>{t("platformOrders.actions.moveTo", { status: labels.status(to) })}</Button>
        ))}
        {can.postRevenue && <Button variant="outline" onClick={() => onAction({ kind: "post" })}><Receipt className="size-4" />{order.revenuePostError ? t("platformOrders.actions.repost") : t("platformOrders.actions.postRevenue")}</Button>}
        {can.returnStock && <Button variant="outline" onClick={() => onAction({ kind: "return" })}><PackageOpen className="size-4" />{t("platformOrders.actions.returnStock")}</Button>}
        {can.cancel && <Button variant="destructive" onClick={() => onAction({ kind: "cancel" })}><Ban className="size-4" />{t("platformOrders.actions.cancel")}</Button>}
      </div>
    </div>
  );
}

function ActionDialog({
  order,
  pending,
  onClose,
}: {
  order: PlatformOrder;
  pending: Pending;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const labels = usePoLabels();
  const run = usePoAction();
  const errorToast = useErrorToast();
  const canForce = useCan(DLV_OPS.providerOrderPriceOverride);
  const [prep, setPrep] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [noteNeeded, setNoteNeeded] = useState(false);
  const [party, setParty] = useState<CancelParty>("restaurant");
  const [disposition, setDisposition] = useState<ReturnDisposition>("resellable");
  const [unmapped, setUnmapped] = useState<string[] | null>(null);
  const [force, setForce] = useState(false);

  const close = (open: boolean) => !open && onClose();
  const common = { open: true, onOpenChange: close, cancelLabel: t("common.cancel"), confirmLoadingLabel: t("common.saving") };

  if (pending.kind === "accept") {
    const prepOk = prep.trim() === "" || (/^\d{1,3}$/.test(prep.trim()) && Number(prep) > 0);

    return (
      <ConfirmDialog
        {...common}
        title={t("platformOrders.accept.title", { ref: order.orderRef })}
        description={t("platformOrders.accept.hint")}
        confirmLabel={t("platformOrders.actions.accept")}
        confirmVariant="primary"
        confirmDisabled={!prepOk || (unmapped !== null && !force)}
        onConfirm={async () => {
          await run.mutateAsync({ id: order.id, input: { kind: "accept", prepMinutes: prep.trim() ? Number(prep) : undefined, forceUnmapped: force || undefined } });
          toast.success(t("platformOrders.accept.done"));
        }}
        onConfirmError={(error) => {
          const failure = toApiError(error);

          if (failure.code === "DLV_UNMAPPED_ITEMS") {
            setUnmapped(unmappedCodes(failure.data.details ?? failure.data));

            return;
          }

          errorToast(error);
        }}
      >
        <div className="space-y-3">
          <FormField id="po-prep" label={t("platformOrders.accept.prep")} description={t("platformOrders.accept.prepHint")} error={prepOk ? undefined : t("platformOrders.accept.prepInvalid")}>
            <Input id="po-prep" inputMode="numeric" dir="ltr" maxLength={3} value={prep} onChange={(event) => setPrep(event.target.value)} />
          </FormField>
          {unmapped !== null && (
            <InfoBanner
              tone="warning"
              icon={<AlertTriangle className="size-4" />}
              title={t("platformOrders.accept.unmapped", { count: unmapped.length || order.lines.filter((line) => !line.mapped).length })}
              description={canForce ? t("platformOrders.accept.unmappedForce") : t("platformOrders.accept.unmappedNoForce")}
            />
          )}
          {unmapped !== null && canForce && (
            <label className="flex items-center gap-2 type-body-sm text-fg">
              <Checkbox checked={force} onCheckedChange={(value) => setForce(value === true)} />
              {t("platformOrders.accept.force")}
            </label>
          )}
        </div>
      </ConfirmDialog>
    );
  }

  if (pending.kind === "reject") {
    return (
      <ConfirmDialog
        {...common}
        title={t("platformOrders.reject.title", { ref: order.orderRef })}
        description={t("platformOrders.reject.hint")}
        confirmLabel={t("platformOrders.actions.reject")}
        confirmDisabled={!reason.trim() || (noteNeeded && !note.trim())}
        onConfirm={async () => {
          await run.mutateAsync({ id: order.id, input: { kind: "reject", reason: reason.trim(), note: note.trim() || undefined } });
          toast.success(t("platformOrders.reject.done"));
        }}
        onConfirmError={(error) => {
          if (toApiError(error).code === "DLV_REJECT_NOTE_REQUIRED") setNoteNeeded(true);
          errorToast(error);
        }}
      >
        <div className="space-y-3">
          <FormField id="po-reject-reason" label={t("platformOrders.reject.reason")} required>
            <Select
              aria-label={t("platformOrders.reject.reason")}
              dir={i18n.dir()}
              value={reason}
              onValueChange={setReason}
              placeholder={t("platformOrders.reject.pick")}
              options={["too_busy", "item_unavailable", "closed", "other"].map((value) => ({ value, label: t(`platformOrders.reject.reasons.${value}`) }))}
            />
          </FormField>
          <FormField id="po-reject-note" label={t("platformOrders.reject.note")} required={noteNeeded || reason === "other"}>
            <Textarea id="po-reject-note" rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
          </FormField>
        </div>
      </ConfirmDialog>
    );
  }

  if (pending.kind === "status") {
    return (
      <ConfirmDialog
        {...common}
        title={t("platformOrders.actions.moveTo", { status: labels.status(pending.to) })}
        description={pending.to === "ready" || pending.to === "picked_up" ? t("platformOrders.statusSentHint") : t("platformOrders.statusHint")}
        confirmLabel={t("common.save")}
        confirmVariant="primary"
        onConfirm={async () => {
          await run.mutateAsync({ id: order.id, input: { kind: "status", to: pending.to } });
          toast.success(t("platformOrders.statusDone", { status: labels.status(pending.to) }));
        }}
        onConfirmError={errorToast}
      />
    );
  }

  if (pending.kind === "post") {
    return (
      <ConfirmDialog
        {...common}
        title={t("platformOrders.actions.postRevenue")}
        description={t("platformOrders.postHint")}
        confirmLabel={t("platformOrders.actions.postRevenue")}
        confirmVariant="primary"
        onConfirm={async () => {
          await run.mutateAsync({ id: order.id, input: { kind: "post-revenue" } });
          toast.success(t("platformOrders.postDone"));
        }}
        onConfirmError={errorToast}
      />
    );
  }

  if (pending.kind === "return") {
    return (
      <ConfirmDialog
        {...common}
        title={t("platformOrders.return.title", { ref: order.orderRef })}
        description={t("platformOrders.return.hint")}
        confirmLabel={t("platformOrders.actions.returnStock")}
        confirmVariant="primary"
        confirmDisabled={!reason.trim()}
        onConfirm={async () => {
          await run.mutateAsync({ id: order.id, input: { kind: "return-stock", disposition, reason: reason.trim() } });
          toast.success(t("platformOrders.return.done"));
        }}
        onConfirmError={errorToast}
      >
        <div className="space-y-3">
          <SegmentedControl
            aria-label={t("platformOrders.return.disposition")}
            dir={i18n.dir()}
            value={disposition}
            onValueChange={(value) => setDisposition(value as ReturnDisposition)}
            options={RETURN_DISPOSITIONS.map((value) => ({ value, label: t(`platformOrders.return.${value}`) }))}
          />
          <FormField id="po-return-reason" label={t("platformOrders.return.reason")} required>
            <Textarea id="po-return-reason" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
          </FormField>
        </div>
      </ConfirmDialog>
    );
  }

  return (
    <ConfirmDialog
      {...common}
      title={t("platformOrders.cancel.title", { ref: order.orderRef })}
      description={t("platformOrders.cancel.hint")}
      confirmLabel={t("platformOrders.actions.cancel")}
      confirmDisabled={!reason.trim()}
      onConfirm={async () => {
        await run.mutateAsync({ id: order.id, input: { kind: "cancel", party, reason: reason.trim() } });
        toast.success(t("platformOrders.cancel.done"));
      }}
      onConfirmError={errorToast}
    >
      <div className="space-y-3">
        <FormField id="po-cancel-party" label={t("platformOrders.cancel.party")} required>
          <SegmentedControl
            aria-label={t("platformOrders.cancel.party")}
            dir={i18n.dir()}
            value={party}
            onValueChange={(value) => setParty(value as CancelParty)}
            options={CANCEL_PARTIES.map((value) => ({ value, label: t(`platformOrders.party.${value}`) }))}
          />
        </FormField>
        <FormField id="po-cancel-reason" label={t("platformOrders.cancel.reason")} required>
          <Textarea id="po-cancel-reason" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}
