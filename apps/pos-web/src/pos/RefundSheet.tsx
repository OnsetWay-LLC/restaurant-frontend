import {
  useState,
} from "react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  formatMoney,
  formatQuantity,
  milliToNumber,
  parseAmount,
} from "./money";

import type {
  OrderControls,
} from "./order-types";

import {
  createIdempotencyKey,
  getReturnable,
  returnOrder,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  REFUND_REASONS,
} from "./pos-logic";

import type {
  OrderDetail,
} from "./pos-types";

import {
  DISPOSITIONS,
  REFUND_TO,
  badPicks,
  cashRefundAllowed,
  effectsFrom,
  needsReturnCustomer,
  needsReturnReference,
  openLines,
  originalMethod,
  paidByMany,
  returnLines,
  returnResultFrom,
  returnTotal,
  type RefundTo,
  type ReturnDisposition,
  type ReturnEffects,
  type ReturnResult,
} from "./returns";

import {
  SheetFrame,
} from "./SheetFrame";

const AUTO = "__auto__";

/*
 * ==========================================
 * RETURN (N4 RET) — credit note, not an edit
 * ==========================================
 *
 * Either lines + quantities (only what can
 * still go back) or one amount (a price
 * correction — no stock moves), never both.
 * Each line goes back to stock, is booked as
 * waste, or neither; left on "automatic" the
 * branch's rules decide. Cash leaves this
 * terminal's drawer by itself.
 */
export function RefundSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const language = i18n.language;
  const dir = i18n.dir();
  const returnable = useQuery({ queryKey: ["pos", "returnable", order.id], queryFn: () => getReturnable(order.id) });
  const [mode, setMode] = useState<"lines" | "amount">("lines");
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [dispositions, setDispositions] = useState<Record<string, ReturnDisposition | "">>({});
  const [defaultDisposition, setDefaultDisposition] = useState<ReturnDisposition | "">("");
  const [amount, setAmount] = useState("");
  const [refundTo, setRefundTo] = useState<RefundTo>("original");
  const [reasonCode, setReasonCode] = useState<string>(REFUND_REASONS[0]);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [key, setKey] = useState(createIdempotencyKey);
  const [done, setDone] = useState<ReturnOutcome | null>(null);

  const data = returnable.data;
  const lines = data ? openLines(data.lines) : [];
  const payments = data?.payments ?? [];
  const original = originalMethod(payments);
  const cashAllowed = cashRefundAllowed(payments);
  const split = paidByMany(payments);
  const requestLines = returnLines(lines, picks, dispositions);
  const bad = badPicks(lines, picks);
  const amountMilli = parseAmount(amount);
  const scopeOk = mode === "lines" ? requestLines.length > 0 && bad.size === 0 : amountMilli !== null && amountMilli > 0n;
  const referenceNeeded = needsReturnReference(refundTo, payments);
  const customerMissing = needsReturnCustomer(refundTo) && !order.customer_id;
  const cashBlocked = refundTo === "cash" && !cashAllowed;
  const valid = scopeOk && (!referenceNeeded || reference.trim().length > 0) && !customerMissing && !cashBlocked;
  const dispositionOptions = [{ value: AUTO, label: t("returns.auto") }, ...DISPOSITIONS.map((value) => ({ value, label: t(`returns.disposition.${value}`) }))];

  const submit = async () => {
    await ctl.run(
      "refund",
      (approval) =>
        returnOrder(
          order.id,
          {
            terminal_id: pos.terminal.id,
            refund_to: refundTo,
            ...(mode === "lines" ? { lines: requestLines, ...(defaultDisposition ? { default_disposition: defaultDisposition } : {}) } : { amount: milliToNumber(amountMilli!) }),
            reason_code: reasonCode,
            reason: reason.trim() || undefined,
            reference: referenceNeeded ? reference.trim() : undefined,
          },
          key,
          approval,
        ),
      {
        onResult: (refund) => {
          const result = returnResultFrom(refund);

          toast.success(t("refund.done", { amount: formatMoney(returnTotal(refund.amount, result), order.currency_code, language) }));
          setDone({ amount: refund.amount, effects: effectsFrom(refund.return_effects), result });
        },
      },
    );

    setKey(createIdempotencyKey());
  };

  if (done) {
    return <ReturnDone order={order} done={done} onClose={onClose} />;
  }

  return (
    <SheetFrame
      title={t("refund.title")}
      description={data && Number(data.refunded_total) > 0 ? t("refund.already", { amount: formatMoney(data.refunded_total, order.currency_code, language) }) : t("refund.hint")}
      onClose={onClose}
      size="lg"
      footer={
        <Button variant="destructive" disabled={!valid || data?.refundable === false} isLoading={ctl.busy === "refund"} onClick={() => void submit()}>
          {t("refund.confirm")}
        </Button>
      }
    >
      {data && data.refundable === false && <InfoBanner tone="warning" title={t("returns.notRefundable")} />}
      {data && <p className="type-body-sm text-fg-secondary">{t("returns.remaining", { amount: formatMoney(data.remaining, order.currency_code, language) })}</p>}

      <SegmentedControl
        aria-label={t("refund.title")}
        dir={dir}
        value={mode}
        onValueChange={(value) => setMode(value as "lines" | "amount")}
        options={[
          { value: "lines", label: t("refund.byLines") },
          { value: "amount", label: t("refund.byAmount") },
        ]}
      />

      {mode === "lines" ? (
        returnable.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : lines.length === 0 ? (
          <p className="rounded-xl bg-surface-muted p-3 type-body-sm text-fg-secondary">{t("returns.nothingLeft")}</p>
        ) : (
          <>
            <ul className="space-y-2">
              {lines.map((line) => (
                <li key={line.line_id} className="space-y-2 rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex-1 type-body-sm text-fg">
                      <bdi>{line.name}</bdi>
                      <span className="block type-caption text-fg-secondary">
                        {t("returns.canReturn", { qty: formatQuantity(line.returnable_quantity), sold: formatQuantity(line.sold_quantity) })}
                      </span>
                    </span>
                    <Input
                      aria-label={t("refund.qty", { name: line.name })}
                      aria-invalid={bad.has(line.line_id) || undefined}
                      inputMode="decimal"
                      dir="ltr"
                      placeholder="0"
                      value={picks[line.line_id] ?? ""}
                      onChange={(event) => setPicks((current) => ({ ...current, [line.line_id]: event.target.value }))}
                      className={`w-24 text-center ${bad.has(line.line_id) ? "border-danger" : ""}`}
                    />
                  </div>
                  {Number(picks[line.line_id] || 0) > 0 && (
                    <Select
                      aria-label={t("returns.dispositionFor", { name: line.name })}
                      dir={dir}
                      value={dispositions[line.line_id] || AUTO}
                      onValueChange={(value) => setDispositions((current) => ({ ...current, [line.line_id]: value === AUTO ? "" : (value as ReturnDisposition) }))}
                      options={dispositionOptions}
                    />
                  )}
                </li>
              ))}
            </ul>
            <FormField id="return-default-disposition" label={t("returns.defaultDisposition")} description={data?.settings.auto_restock === false ? t("returns.autoRestockOff") : t("returns.defaultHint")}>
              <Select aria-label={t("returns.defaultDisposition")} dir={dir} value={defaultDisposition || AUTO} onValueChange={(value) => setDefaultDisposition(value === AUTO ? "" : (value as ReturnDisposition))} options={dispositionOptions} />
            </FormField>
          </>
        )
      ) : (
        <>
          <FormField id="refund-amount" label={t("refund.amount")}>
            <Input inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} className="h-12 text-lg" />
          </FormField>
          <p className="type-caption text-fg-secondary">{t("returns.amountNoStock")}</p>
        </>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="refund-to"
          label={t("refund.method")}
          description={
            refundTo === "original" && split
              ? t("returns.originalSplit")
              : refundTo === "original" && original
                ? t("returns.originalIs", { method: t(`method.${original}`, { defaultValue: t("returns.to.original") }) })
                : !cashAllowed
                  ? t("returns.noCashPayment")
                  : undefined
          }
          error={cashBlocked ? t("returns.noCashPayment") : undefined}
        >
          <Select
            aria-label={t("refund.method")}
            dir={dir}
            value={refundTo}
            onValueChange={(value) => setRefundTo(value as RefundTo)}
            options={REFUND_TO.map((value) => ({ value, label: t(`returns.to.${value}`), disabled: value === "cash" && !cashAllowed }))}
          />
        </FormField>
        <FormField id="refund-reason-code" label={t("refund.reasonCode")}>
          <Select aria-label={t("refund.reasonCode")} dir={dir} value={reasonCode} onValueChange={setReasonCode} options={REFUND_REASONS.map((value) => ({ value, label: t(`refundReason.${value}`) }))} />
        </FormField>
      </div>
      {customerMissing && <InfoBanner tone="warning" title={t("refund.customerNeeded")} />}
      {referenceNeeded && (
        <FormField id="refund-reference" label={t("refund.reference")} required>
          <Input maxLength={100} value={reference} onChange={(event) => setReference(event.target.value)} />
        </FormField>
      )}
      <FormField id="refund-reason" label={t("refund.reason")}>
        <Input maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </SheetFrame>
  );
}

interface ReturnOutcome {
  amount: string;
  effects: ReturnEffects | null;
  result: ReturnResult;
}

const STOCK_TONE = {
  done: "success",
  processing: "info",
  partial: "warning",
  none: "neutral",
  failed: "danger",
} as const;

/*
 * What happened: the money out of the drawer
 * and the stock. "Failed" = the money left but
 * the stock didn't come back yet (the system
 * tries again by itself).
 */
function ReturnDone({ order, done, onClose }: { order: OrderDetail; done: ReturnOutcome; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const language = i18n.language;
  const money = (value: string) => formatMoney(value, order.currency_code, language);
  const effects = done.effects;

  return (
    <SheetFrame title={t("returns.doneTitle")} onClose={onClose} footer={<Button onClick={onClose}>{t("common.close")}</Button>}>
      <div className="flex items-center gap-3 rounded-2xl bg-success/10 p-4">
        <CheckCircle2 aria-hidden="true" className="size-8 text-success" />
        <p className="type-section-title text-fg">{t("refund.done", { amount: money(returnTotal(done.amount, done.result)) })}</p>
      </div>

      {done.result.splits.length > 1 && (
        <div className="space-y-2">
          <p className="type-body-sm font-medium text-fg">{t("returns.splitTitle")}</p>
          <ul className="space-y-2">
            {done.result.splits.map((row, index) => (
              <li key={`${row.refundNo}-${index}`} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 type-body-sm">
                <span className="min-w-0">
                  <span className="block text-fg">{t(`method.${row.method}`, { defaultValue: t("returns.to.original") })}</span>
                  {row.refundNo && (
                    <bdi dir="ltr" className="block type-caption text-fg-secondary">
                      {row.refundNo}
                    </bdi>
                  )}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-fg" dir="ltr">
                  {money(row.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {done.result.restoredPoints !== null && Number(done.result.restoredPoints) > 0 && (
        <InfoBanner tone="info" title={t("returns.pointsRestored", { points: Number(done.result.restoredPoints).toLocaleString(language) })} />
      )}

      {effects ? (
        <>
          <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-surface-muted p-4 type-body-sm">
            <dt className="text-fg-secondary">{t("returns.stock")}</dt>
            <dd>
              <Badge variant={STOCK_TONE[effects.stockStatus]}>{t(`returns.stockStatus.${effects.stockStatus}`)}</Badge>
            </dd>
            {Number(effects.drawerCashOut) > 0 && (
              <>
                <dt className="text-fg-secondary">{t("returns.cashOut")}</dt>
                <dd className="font-semibold tabular-nums text-fg">{money(effects.drawerCashOut)}</dd>
              </>
            )}
            {effects.drawerExpectedAfter !== null && Number(effects.drawerCashOut) > 0 && (
              <>
                <dt className="text-fg-secondary">{t("returns.drawerAfter")}</dt>
                <dd className="tabular-nums text-fg">{money(effects.drawerExpectedAfter)}</dd>
              </>
            )}
          </dl>
          {effects.drawerShortfall && <InfoBanner tone="warning" icon={<AlertTriangle className="size-4" />} title={t("returns.shortfall")} />}
          {effects.stockStatus === "failed" && <InfoBanner tone="warning" icon={<AlertTriangle className="size-4" />} title={t("returns.stockFailed")} />}
          {effects.lines.length > 0 && (
            <ul className="space-y-1">
              {effects.lines.map((line, index) => (
                <li key={`${line.name}-${index}`} className="flex items-center justify-between gap-2 type-body-sm">
                  <span className="text-fg">
                    <bdi>{line.name}</bdi> × <bdi dir="ltr">{formatQuantity(line.quantity)}</bdi>
                  </span>
                  <Badge variant="neutral">{t(`returns.disposition.${line.disposition}`)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <InfoBanner tone="info" title={t("returns.effectsLater")} />
      )}
    </SheetFrame>
  );
}
