import {
  useState,
} from "react";

import {
  Gavel,
  MessageSquareWarning,
  Plus,
  StepForward,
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
  Button,
  ConfirmDialog,
  FormField,
  Input,
  RowActionsMenu,
  SegmentedControl,
  StatusBadge,
  Textarea,
  toast,
  type RowActionItem,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../../lib/money";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  Pager,
} from "../../../templates/Pager";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  useDlvRead,
  useDlvSend,
} from "./settlement.api";

import {
  DISPUTE_DECISIONS,
  amountOk,
  disputeDecidable,
  disputeNext,
  listOf,
  mapDispute,
  totalOf,
  type Dispute,
} from "./settlement-logic";

import {
  Loaded,
  ProviderSelect,
} from "./settlement-ui";

/*
 * ==========================================
 * DISPUTES WITH A PLATFORM (D1 §6)
 * ==========================================
 *
 * A claim against the platform (wrong
 * commission, missing payout, …): open →
 * submitted → under review → decided. The
 * decision needs a second person: whoever
 * opened it can't decide it.
 */
const PAGE_SIZE = 20;

const STATUS_TONE: Record<string, StatusBadgeStatus> = {
  open: "pending",
  submitted: "info",
  under_review: "warning",
  won: "success",
  partially_won: "success",
  lost: "error",
  decided: "inactive",
};

type Pending = { kind: "progress"; dispute: Dispute; to: string } | { kind: "decide"; dispute: Dispute };

export function DisputesTab() {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const canManage = useCan(DLV_OPS.disputeManage);
  const canApprove = useCan(DLV_OPS.disputeApprove);
  const [providerId, setProviderId] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const query = useDlvRead("disputes", { provider_id: providerId, page, limit: PAGE_SIZE }, { paged: true });
  const rows = listOf(query.data).map(mapDispute);
  const pageCount = Math.max(1, Math.ceil(totalOf(query.data, rows.length) / PAGE_SIZE));
  const statusLabel = (value: string) => t(`settlement.disputes.status.${value}`, { defaultValue: t("settlement.otherStatus") });

  const menu = (dispute: Dispute): RowActionItem[] => [
    ...(canManage
      ? disputeNext(dispute).slice(0, 1).map((to) => ({ id: `to-${to}`, label: t("settlement.disputes.moveTo", { status: statusLabel(to) }), icon: <StepForward />, onSelect: () => setPending({ kind: "progress", dispute, to }) }))
      : []),
    ...(canApprove && disputeDecidable(dispute) ? [{ id: "decide", label: t("settlement.disputes.decide"), icon: <Gavel />, onSelect: () => setPending({ kind: "decide", dispute }) }] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <ProviderSelect id="dsp-provider" value={providerId} allowAll onChange={(value) => { setProviderId(value); setPage(1); }} />
        {canManage && <Button onClick={() => setCreating(true)}><Plus className="size-4" />{t("settlement.disputes.add")}</Button>}
      </div>

      <Loaded query={query} isEmpty={rows.length === 0} empty={{ icon: <MessageSquareWarning className="size-6" />, title: t("settlement.disputes.empty") }}>
        <ul className={`divide-y divide-border rounded-card border border-border bg-surface ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          {rows.map((dispute) => {
            const items = menu(dispute);

            return (
              <li key={dispute.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{dispute.providerName ?? "—"}</span>
                    {dispute.number && <bdi dir="ltr" className="font-mono type-caption text-fg-muted">{dispute.number}</bdi>}
                    <StatusBadge status={STATUS_TONE[dispute.decision ?? dispute.status] ?? "inactive"}>{statusLabel(dispute.decision ?? dispute.status)}</StatusBadge>
                  </p>
                  <p className="type-caption text-fg-muted">
                    {dispute.orderRef && <bdi dir="ltr">{dispute.orderRef}</bdi>}
                    {dispute.orderRef && " · "}
                    <bdi className="font-medium text-fg">{money.format(dispute.amount)}</bdi>
                    {dispute.createdAt && <> · <bdi>{formatDateTime(dispute.createdAt, locale)}</bdi></>}
                  </p>
                  {dispute.reason && <p className="type-caption text-fg-secondary">«{dispute.reason}»</p>}
                </div>
                {items.length > 0 && <RowActionsMenu label={t("settlement.disputes.actionsFor", { name: dispute.providerName ?? "" })} dir={i18n.dir()} items={items} />}
              </li>
            );
          })}
        </ul>
      </Loaded>
      <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />

      {creating && <DisputeSheet onClose={() => setCreating(false)} />}
      {pending && <DisputeDialog pending={pending} statusLabel={statusLabel} onClose={() => setPending(null)} />}
    </div>
  );
}

function DisputeDialog({
  pending,
  statusLabel,
  onClose,
}: {
  pending: Pending;
  statusLabel: (value: string) => string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const [decision, setDecision] = useState<string>(DISPUTE_DECISIONS[0]);
  const [selfBlocked, setSelfBlocked] = useState(false);
  const deciding = pending.kind === "decide";

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={deciding ? t("settlement.disputes.decideTitle") : t("settlement.disputes.moveTo", { status: statusLabel(pending.to) })}
      description={deciding ? t("settlement.disputes.decideHint") : t("settlement.disputes.progressHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={deciding ? t("settlement.disputes.decide") : t("common.save")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={selfBlocked}
      onConfirm={async () => {
        if (pending.kind === "decide") {
          await send.mutateAsync({ path: `disputes/${pending.dispute.id}/actions/decide`, body: { decision } });
          toast.success(t("settlement.disputes.decided"));
        } else {
          await send.mutateAsync({ path: `disputes/${pending.dispute.id}/actions/progress`, body: { to: pending.to } });
          toast.success(t("settlement.disputes.moved", { status: statusLabel(pending.to) }));
        }
      }}
      onConfirmError={(error) => {
        if (toApiError(error).code === "DLV_SELF_APPROVAL") {
          setSelfBlocked(true);

          return;
        }

        errorToast(error);
      }}
    >
      {deciding && (
        <div className="space-y-3">
          <SegmentedControl
            aria-label={t("settlement.disputes.decision")}
            dir={i18n.dir()}
            value={decision}
            onValueChange={setDecision}
            options={DISPUTE_DECISIONS.map((value) => ({ value, label: statusLabel(value) }))}
          />
          {selfBlocked && <p role="alert" className="rounded-control bg-danger/10 p-3 type-body-sm text-danger">{t("settlement.disputes.selfApproval")}</p>}
        </div>
      )}
    </ConfirmDialog>
  );
}

function DisputeSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const [providerId, setProviderId] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const ok = providerId && amountOk(amount) && reason.trim();

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("settlement.disputes.addTitle")}
      description={t("settlement.disputes.addHint")}
      submitLabel={t("settlement.disputes.add")}
      isSubmitting={send.isPending}
      isDirty={Boolean(providerId || amount || reason)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (!ok) return;

        try {
          await send.mutateAsync({
            path: "disputes",
            body: { provider_id: providerId, amount: amount.trim(), reason: reason.trim(), ...(orderRef.trim() ? { provider_order_id: orderRef.trim() } : {}) },
          });
          toast.success(t("settlement.disputes.added"));
          onClose();
        } catch (error) {
          errorToast(error);
        }
      }}
    >
      <ProviderSelect id="dsp-new-provider" value={providerId} className="" onChange={setProviderId} />
      <FormField id="dsp-new-order" label={t("settlement.fields.provider_order_id")} description={t("settlement.disputes.orderHint")}>
        <Input id="dsp-new-order" dir="ltr" maxLength={100} value={orderRef} onChange={(event) => setOrderRef(event.target.value)} />
      </FormField>
      <FormField id="dsp-new-amount" label={t("settlement.fields.amount")} required error={tried && !amountOk(amount) ? t("settlement.amountInvalid") : undefined}>
        <Input id="dsp-new-amount" dir="ltr" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </FormField>
      <FormField id="dsp-new-reason" label={t("settlement.reason")} required error={tried && !reason.trim() ? t("settlement.reasonRequired") : undefined}>
        <Textarea id="dsp-new-reason" rows={3} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
