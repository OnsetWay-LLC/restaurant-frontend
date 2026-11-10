import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../branch/branch.types";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  BranchField,
  CustomerPicker,
  type PickedCustomer,
} from "../crm/crm-ui";

import {
  useTerminals,
} from "../pos/pos-common";

import {
  LOY,
  useCardAction,
  useCardTypes,
  useCheckBalance,
  useSellCard,
  type CardBalance,
  type CardIssueResult,
  type GiftCard,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  cardNumberProblem,
  hasProblems,
  saleBody,
  saleProblems,
  SALE_METHODS,
  type SaleMethod,
  type SaleValues,
} from "./loyalty-logic";

import {
  CardStatusBadge,
} from "./loyalty-ui";

import {
  useKeyedSubmit,
} from "./loyalty-hooks";

/*
 * Till picker for cash: the branch's active
 * terminals (a cash sale needs an open shift on
 * it — POS_NO_OPEN_SHIFT otherwise).
 */
export function TerminalField({
  branchId,
  value,
  invalid,
  onChange,
}: {
  branchId: string;
  value: string;
  invalid: boolean;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const terminals = useTerminals({ branch_id: branchId || undefined, status: "active", limit: 100 });
  const rows = branchId ? (terminals.data?.items ?? []).filter((row) => row.branch_id === branchId && row.status === "active") : [];

  return (
    <Select
      aria-label={t("sale.terminal")}
      dir={i18n.dir()}
      value={value || undefined}
      isInvalid={invalid}
      disabled={!branchId}
      placeholder={rows.length ? t("sale.chooseTerminal") : t("sale.noTerminals")}
      onValueChange={onChange}
      options={rows.map((row) => ({ value: row.id, label: row.name }))}
    />
  );
}

function useDefaultBranch() {
  const { selectedBranchId } = useBranchContext();

  return selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : "";
}

/*
 * Sell a new card, sell (activate) one from a
 * batch, or reload (§5.2). All three are K.
 */
export function SaleSheet({
  kind,
  card,
  onDone,
  onClose,
}: {
  kind: "sell" | "activate" | "reload";
  card?: GiftCard;
  onDone: (result: CardIssueResult) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const canPromo = useCan(LOY.cardPromo);
  const types = useCardTypes(true, kind === "sell");
  const sell = useSellCard();
  const action = useCardAction();
  const keyed = useKeyedSubmit();
  const branch = useDefaultBranch();
  const [values, setValues] = useState<SaleValues>({ type_id: "", amount: "", method: "cash", branch_id: branch, terminal_id: "", reason: "", buyer_customer_id: "", recipient_customer_id: "" });
  const [buyer, setBuyer] = useState<PickedCustomer | null>(null);
  const [recipient, setRecipient] = useState<PickedCustomer | null>(null);
  const [tried, setTried] = useState(false);
  const type = (types.data ?? []).find((row) => row.id === values.type_id);
  const problems = saleProblems(values, { needsType: kind === "sell", min: type?.min_amount, max: type?.max_amount });
  const shown = (key: keyof SaleValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = (patch: Partial<SaleValues>) => setValues({ ...values, ...patch });
  const methods = SALE_METHODS.filter((method) => method !== "promo" || canPromo);
  const busy = sell.isPending || action.isPending;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(`sale.titles.${kind}`)}
      description={t(`sale.hints.${kind}`)}
      submitLabel={t(`sale.submit.${kind}`)}
      isSubmitting={busy}
      isDirty={Boolean(values.amount || values.type_id || values.reason)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (hasProblems(problems)) return;

        try {
          const body = saleBody(values, kind);
          const result = kind === "sell" ? await sell.mutateAsync({ body, key: keyed.key }) : await action.mutateAsync({ id: card?.id ?? "", action: kind, body, key: keyed.key });

          keyed.settle();
          toast.success(t(`sale.done.${kind}`));
          onDone(result);
        } catch (error) {
          keyed.settle(error);
          showError(error);
        }
      }}
    >
      {kind === "sell" && (
        <FormField id="loy-sale-type" label={t("sale.type")} required error={shown("type_id")}>
          <Select
            aria-label={t("sale.type")}
            dir={i18n.dir()}
            value={values.type_id || undefined}
            isInvalid={Boolean(shown("type_id"))}
            placeholder={t("sale.chooseType")}
            onValueChange={(type_id) => {
              const picked = (types.data ?? []).find((row) => row.id === type_id);

              set({ type_id, amount: picked?.face_value ? String(Number(picked.face_value)) : values.amount });
            }}
            options={(types.data ?? []).map((row) => ({ value: row.id, label: row.name }))}
          />
        </FormField>
      )}
      <FormField
        id="loy-sale-amount"
        label={t("sale.amount")}
        description={type?.min_amount || type?.max_amount ? t("sale.limits", { min: type.min_amount ? Number(type.min_amount) : "—", max: type.max_amount ? Number(type.max_amount) : "—" }) : undefined}
        required
        error={shown("amount")}
      >
        <Input id="loy-sale-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => set({ amount: event.target.value })} />
      </FormField>
      <FormField id="loy-sale-method" label={t("sale.method")}>
        <SegmentedControl
          aria-label={t("sale.method")}
          dir={i18n.dir()}
          value={values.method}
          onValueChange={(value) => set({ method: value as SaleMethod, terminal_id: "" })}
          options={methods.map((method) => ({ value: method, label: t(`sale.methods.${method}`) }))}
        />
      </FormField>
      <FormField id="loy-sale-branch" label={t("common.branch")} required error={shown("branch_id")}>
        <BranchField id="loy-sale-branch" label={t("common.branch")} value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(branch_id) => set({ branch_id, terminal_id: "" })} />
      </FormField>
      {values.method === "cash" && (
        <FormField id="loy-sale-terminal" label={t("sale.terminal")} description={t("sale.terminalHint")} required error={shown("terminal_id")}>
          <TerminalField branchId={values.branch_id} value={values.terminal_id} invalid={Boolean(shown("terminal_id"))} onChange={(terminal_id) => set({ terminal_id })} />
        </FormField>
      )}
      {kind !== "reload" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="loy-sale-buyer" label={t("sale.buyer")}>
            <CustomerPicker
              id="loy-sale-buyer"
              label={t("sale.buyer")}
              value={buyer?.id ?? ""}
              selectedLabel={buyer?.name}
              onPick={(picked) => {
                setBuyer(picked);
                set({ buyer_customer_id: picked?.id ?? "" });
              }}
            />
          </FormField>
          <FormField id="loy-sale-recipient" label={t("sale.recipient")}>
            <CustomerPicker
              id="loy-sale-recipient"
              label={t("sale.recipient")}
              value={recipient?.id ?? ""}
              selectedLabel={recipient?.name}
              onPick={(picked) => {
                setRecipient(picked);
                set({ recipient_customer_id: picked?.id ?? "" });
              }}
            />
          </FormField>
        </div>
      )}
      <FormField id="loy-sale-reason" label={t("sale.reason")} description={values.method === "promo" ? t("sale.promoHint") : undefined} required={values.method === "promo"} error={shown("reason")}>
        <Textarea id="loy-sale-reason" rows={2} maxLength={300} value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

/*
 * Cash refund of a small balance (§5.2, K):
 * only under the owner's threshold.
 */
export function CashRefundSheet({
  card,
  onClose,
}: {
  card: GiftCard;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const { format } = useMoney();
  const showError = useLoyErrorToast();
  const action = useCardAction();
  const keyed = useKeyedSubmit();
  const branch = useDefaultBranch();
  const [branchId, setBranchId] = useState(branch);
  const [terminal, setTerminal] = useState("");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const reasonBad = reason.trim().length < 3 || reason.trim().length > 300;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("ops.cashRefundTitle")}
      description={t("ops.cashRefundHint", { amount: format(card.balance) })}
      submitLabel={t("ops.cashRefund")}
      submitVariant="destructive"
      isSubmitting={action.isPending}
      isDirty={Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (reasonBad || !branchId || !terminal) return;

        try {
          await action.mutateAsync({ id: card.id, action: "cash-refund", body: { reason: reason.trim(), branch_id: branchId, terminal_id: terminal }, key: keyed.key });
          keyed.settle();
          toast.success(t("ops.cashRefunded"));
          onClose();
        } catch (error) {
          keyed.settle(error);
          showError(error);
        }
      }}
    >
      <FormField id="loy-refund-branch" label={t("common.branch")} required error={tried && !branchId ? t("errors.branch") : undefined}>
        <BranchField id="loy-refund-branch" label={t("common.branch")} value={branchId} invalid={tried && !branchId} onChange={(id) => {
          setBranchId(id);
          setTerminal("");
        }} />
      </FormField>
      <FormField id="loy-refund-terminal" label={t("sale.terminal")} required error={tried && !terminal ? t("errors.terminal") : undefined}>
        <TerminalField branchId={branchId} value={terminal} invalid={tried && !terminal} onChange={setTerminal} />
      </FormField>
      <FormField id="loy-refund-reason" label={t("common.reason")} required error={tried && reasonBad ? t(reason.trim().length > 300 ? "errors.tooLong" : "errors.tooShort") : undefined}>
        <Textarea id="loy-refund-reason" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * Balance check by number (+ PIN): nothing is
 * written; 5 wrong PINs lock the card 30 min.
 */
export function BalanceSheet({
  onOpenCard,
  onClose,
}: {
  onOpenCard: (id: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const showError = useLoyErrorToast();
  const check = useCheckBalance();
  const [number, setNumber] = useState("");
  const [pin, setPin] = useState("");
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<CardBalance | null>(null);
  const problem = cardNumberProblem(number);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("balance.title")}
      description={t("balance.hint")}
      submitLabel={t("balance.check")}
      isSubmitting={check.isPending}
      isDirty={false}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          setResult(await check.mutateAsync({ card_number: number.replace(/[\s-]/g, ""), pin: pin.trim() || undefined }));
        } catch (error) {
          setResult(null);
          showError(error);
        }
      }}
    >
      <FormField id="loy-balance-number" label={t("balance.number")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="loy-balance-number" dir="ltr" autoComplete="off" inputMode="numeric" maxLength={48} value={number} onChange={(event) => setNumber(event.target.value)} />
      </FormField>
      <FormField id="loy-balance-pin" label={t("balance.pin")} description={t("balance.pinHint")}>
        <Input id="loy-balance-pin" dir="ltr" type="password" autoComplete="off" inputMode="numeric" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value)} />
      </FormField>
      {result && (
        <InfoBanner
          tone={result.status === "active" || result.status === "partially_used" ? "success" : "warning"}
          title={t("balance.result", { amount: format(result.balance), number: result.masked_number })}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <CardStatusBadge status={result.status} />
              {result.expires_at && <span>{t("balance.expires", { date: formatDate(result.expires_at, language) })}</span>}
              <button type="button" className="font-medium text-brand-primary underline-offset-4 hover:underline" onClick={() => onOpenCard(result.card_id)}>
                {t("balance.open")}
              </button>
            </span>
          }
        />
      )}
    </FormSheet>
  );
}
