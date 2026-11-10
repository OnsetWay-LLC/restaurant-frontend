import {
  useState,
} from "react";

import {
  Banknote,
  Plus,
  Split,
  Trash2,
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
  FormField,
  IconButton,
  Input,
  Select,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  sumUnits,
  toUnits,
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
  amountOk,
  listOf,
  mapCycle,
  mapPayout,
  totalOf,
  type Allocation,
  type Payout,
} from "./settlement-logic";

import {
  Loaded,
  ProviderSelect,
} from "./settlement-ui";

/*
 * ==========================================
 * PLATFORM PAYOUTS (D1 §7)
 * ==========================================
 *
 * Money the platform transferred, split over
 * the cycles it pays. An allocation can't
 * exceed the payout; a wrong one is voided,
 * not deleted.
 */
const PAGE_SIZE = 20;

export function PayoutsTab() {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const canManage = useCan(DLV_OPS.cyclePost);
  const [providerId, setProviderId] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [allocating, setAllocating] = useState<Payout | null>(null);
  const [voiding, setVoiding] = useState<Allocation | null>(null);
  const query = useDlvRead("payouts", { provider_id: providerId, page, limit: PAGE_SIZE }, { paged: true });
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const rows = listOf(query.data).map((row) => ({ ...mapPayout(row), providerId: String(row.provider_id ?? "") }));
  const pageCount = Math.max(1, Math.ceil(totalOf(query.data, rows.length) / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <ProviderSelect id="pay-provider" value={providerId} allowAll onChange={(value) => { setProviderId(value); setPage(1); }} />
        {canManage && <Button onClick={() => setCreating(true)}><Plus className="size-4" />{t("settlement.payouts.add")}</Button>}
      </div>

      <Loaded query={query} isEmpty={rows.length === 0} empty={{ icon: <Banknote className="size-6" />, title: t("settlement.payouts.empty") }}>
        <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          {rows.map((payout) => (
            <li key={payout.id} className="space-y-3 rounded-card border border-border bg-surface p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-fg">{payout.providerName ?? "—"}</p>
                  <p className="type-caption text-fg-muted">{payout.receivedAt && <bdi>{formatDateTime(payout.receivedAt, locale)}</bdi>}</p>
                  <p className="type-body-sm text-fg-secondary">
                    {t("settlement.fields.amount")}: <bdi className="font-semibold text-fg">{money.format(payout.amount)}</bdi> · {t("settlement.payouts.allocated")}: <bdi>{money.format(payout.allocated)}</bdi>
                    {payout.remaining && Number(payout.remaining) > 0 && <> · <span className="text-warning">{t("settlement.payouts.remaining")}: <bdi>{money.format(payout.remaining)}</bdi></span></>}
                  </p>
                </div>
                {canManage && (
                  <Button variant="outline" size="sm" onClick={() => setAllocating(payout)}>
                    <Split className="size-4" />
                    {t("settlement.payouts.allocate")}
                  </Button>
                )}
              </div>
              {payout.allocations.length > 0 && (
                <ul className="divide-y divide-border rounded-control border border-border">
                  {payout.allocations.map((allocation) => (
                    <li key={allocation.id} className="flex items-center justify-between gap-3 px-3 py-2 type-body-sm">
                      <span className={allocation.voided ? "text-fg-muted line-through" : "text-fg"}>
                        {allocation.cycleLabel ?? t("settlement.payouts.cycle")} · <bdi>{money.format(allocation.amount)}</bdi>
                      </span>
                      {allocation.voided ? (
                        <Badge variant="neutral">{t("settlement.payouts.voided")}</Badge>
                      ) : (
                        canManage && <IconButton aria-label={t("settlement.payouts.void")} variant="ghost" icon={<XCircle className="size-4" />} onClick={() => setVoiding(allocation)} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Loaded>
      <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />

      {creating && <PayoutSheet onClose={() => setCreating(false)} />}
      {allocating && <AllocateSheet payout={allocating} providerId={(allocating as Payout & { providerId: string }).providerId} onClose={() => setAllocating(null)} />}
      {voiding && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setVoiding(null)}
          title={t("settlement.payouts.voidTitle")}
          description={t("settlement.payouts.voidHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("settlement.payouts.void")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await send.mutateAsync({ path: `allocations/${voiding.id}/actions/void` });
            toast.success(t("settlement.payouts.voidDone"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}

function PayoutSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const [providerId, setProviderId] = useState("");
  const [amount, setAmount] = useState("");
  const [tried, setTried] = useState(false);

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("settlement.payouts.addTitle")}
      description={t("settlement.payouts.addHint")}
      submitLabel={t("common.save")}
      isSubmitting={send.isPending}
      isDirty={Boolean(providerId || amount)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!providerId || !amountOk(amount)) return;

        try {
          await send.mutateAsync({ path: "payouts", body: { provider_id: providerId, amount: amount.trim() } });
          toast.success(t("settlement.payouts.added"));
          onClose();
        } catch (error) {
          errorToast(error);
        }
      }}
    >
      <ProviderSelect id="pay-new-provider" value={providerId} className="" onChange={setProviderId} />
      <FormField id="pay-new-amount" label={t("settlement.fields.amount")} required error={tried && !amountOk(amount) ? t("settlement.amountInvalid") : undefined}>
        <Input id="pay-new-amount" dir="ltr" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function AllocateSheet({
  payout,
  providerId,
  onClose,
}: {
  payout: Payout;
  providerId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const locale = i18n.resolvedLanguage ?? "en";
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const cycles = useDlvRead("cycles", { provider_id: providerId, limit: 100 });
  const options = listOf(cycles.data)
    .map(mapCycle)
    .filter((cycle) => cycle.status !== "reversed")
    .map((cycle) => ({ value: cycle.id, label: [cycle.label, cycle.periodFrom && cycle.periodTo ? `${formatDay(cycle.periodFrom, locale)} – ${formatDay(cycle.periodTo, locale)}` : null].filter(Boolean).join(" · ") || "—" }));
  const [lines, setLines] = useState([{ cycleId: "", amount: "" }]);
  const [tried, setTried] = useState(false);
  const filled = lines.filter((line) => line.cycleId || line.amount);
  const total = sumUnits(filled.map((line) => line.amount));
  const room = toUnits(payout.remaining ?? payout.amount) ?? 0n;
  const ok = filled.length > 0 && filled.every((line) => line.cycleId && amountOk(line.amount)) && total <= room;

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("settlement.payouts.allocateTitle", { name: payout.providerName ?? "" })}
      description={t("settlement.payouts.allocateHint", { amount: money.format(payout.remaining ?? payout.amount) })}
      submitLabel={t("settlement.payouts.allocate")}
      isSubmitting={send.isPending}
      isDirty={filled.length > 0}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (!ok) return;

        try {
          await send.mutateAsync({ path: `payouts/${payout.id}/allocations`, body: { allocations: filled.map((line) => ({ cycle_id: line.cycleId, amount: line.amount.trim() })) } });
          toast.success(t("settlement.payouts.allocateDone"));
          onClose();
        } catch (error) {
          errorToast(error);
        }
      }}
    >
      {lines.map((line, index) => (
        <div key={index} className="grid grid-cols-[1fr_7rem_auto] items-end gap-2">
          <FormField id={`alloc-cycle-${index}`} label={t("settlement.payouts.cycle")} className="gap-1">
            <Select
              aria-label={t("settlement.payouts.cycle")}
              dir={i18n.dir()}
              value={line.cycleId}
              onValueChange={(cycleId) => setLines(lines.map((entry, at) => (at === index ? { ...entry, cycleId } : entry)))}
              placeholder={t("settlement.payouts.pickCycle")}
              options={options}
            />
          </FormField>
          <FormField id={`alloc-amount-${index}`} label={t("settlement.fields.amount")} className="gap-1">
            <Input id={`alloc-amount-${index}`} dir="ltr" inputMode="decimal" value={line.amount} onChange={(event) => setLines(lines.map((entry, at) => (at === index ? { ...entry, amount: event.target.value } : entry)))} />
          </FormField>
          <IconButton aria-label={t("settlement.payouts.removeLine")} variant="ghost" disabled={lines.length === 1} icon={<Trash2 className="size-4" />} onClick={() => setLines(lines.filter((_, at) => at !== index))} />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => setLines([...lines, { cycleId: "", amount: "" }])}>
        <Plus className="size-4" />
        {t("settlement.payouts.addLine")}
      </Button>
      {tried && !ok && <p role="alert" className="type-caption text-danger">{total > room ? t("settlement.payouts.overAllocated") : t("settlement.payouts.linesInvalid")}</p>}
    </FormSheet>
  );
}
