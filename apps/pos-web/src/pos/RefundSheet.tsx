import {
  useState,
} from "react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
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
  getOrderInvoice,
  listRefunds,
  refundOrder,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  REFUND_METHODS,
  REFUND_REASONS,
  needsCustomer,
  needsReference,
  refundRequestLines,
  refundableLines,
} from "./pos-logic";

import type {
  OrderDetail,
  RefundMethod,
} from "./pos-types";

import {
  SheetFrame,
} from "./SheetFrame";

/*
 * ==========================================
 * REFUND (§7) — credit note, not an edit
 * ==========================================
 *
 * Either lines + quantities (from the invoice
 * snapshot) or one amount, never both. Paid
 * out from this terminal's open drawer.
 */
export function RefundSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const language = i18n.language;
  const invoice = useQuery({ queryKey: ["pos", "invoice", order.id], queryFn: () => getOrderInvoice(order.id) });
  const refunds = useQuery({ queryKey: ["pos", "refunds", order.id], queryFn: () => listRefunds(order.id) });
  const [mode, setMode] = useState<"lines" | "amount">("lines");
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<RefundMethod>("cash");
  const [reasonCode, setReasonCode] = useState<string>(REFUND_REASONS[0]);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [key, setKey] = useState(createIdempotencyKey);

  const lines = invoice.data ? refundableLines(invoice.data.snapshot.lines) : [];
  const requestLines = refundRequestLines(lines, picks);
  const amountMilli = parseAmount(amount);
  const scopeOk = mode === "lines" ? requestLines.length > 0 : amountMilli !== null && amountMilli > 0n;
  const valid = scopeOk && (!needsReference(method) || reference.trim().length > 0) && !(needsCustomer(method) && !order.customer_id);

  const submit = async () => {
    await ctl.run(
      "refund",
      (approval) =>
        refundOrder(
          order.id,
          {
            terminal_id: pos.terminal.id,
            method,
            ...(mode === "lines" ? { lines: requestLines } : { amount: milliToNumber(amountMilli!) }),
            reason_code: reasonCode,
            reason: reason.trim() || undefined,
            reference: needsReference(method) ? reference.trim() : undefined,
          },
          key,
          approval,
        ),
      {
        onResult: (refund) => {
          toast.success(t("refund.done", { amount: formatMoney(refund.amount, order.currency_code, language) }));
          onClose();
        },
      },
    );

    setKey(createIdempotencyKey());
  };

  return (
    <SheetFrame
      title={t("refund.title")}
      description={refunds.data && Number(refunds.data.refunded_total) > 0 ? t("refund.already", { amount: formatMoney(refunds.data.refunded_total, order.currency_code, language) }) : t("refund.hint")}
      onClose={onClose}
      size="lg"
      footer={
        <Button variant="destructive" disabled={!valid} isLoading={ctl.busy === "refund"} onClick={() => void submit()}>
          {t("refund.confirm")}
        </Button>
      }
    >
      <SegmentedControl aria-label={t("refund.title")}
        dir={i18n.dir()}
        value={mode}
        onValueChange={(value) => setMode(value as "lines" | "amount")}
        options={[
          { value: "lines", label: t("refund.byLines") },
          { value: "amount", label: t("refund.byAmount") },
        ]}
      />

      {mode === "lines" ? (
        invoice.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <ul className="space-y-2">
            {lines.map((line) => (
              <li key={line.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                <span className="flex-1 type-body-sm text-fg">
                  {line.name}
                  <span className="block type-caption text-fg-secondary">{t("refund.sold", { qty: formatQuantity(line.quantity) })}</span>
                </span>
                <Input aria-label={t("refund.qty", { name: line.name })} inputMode="decimal" dir="ltr" placeholder="0" value={picks[line.id] ?? ""} onChange={(event) => setPicks((current) => ({ ...current, [line.id]: event.target.value }))} className="w-24 text-center" />
              </li>
            ))}
          </ul>
        )
      ) : (
        <FormField id="refund-amount" label={t("refund.amount")}>
          <Input inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} className="h-12 text-lg" />
        </FormField>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="refund-method" label={t("refund.method")}>
          <Select aria-label={t("refund.method")} dir={i18n.dir()} value={method} onValueChange={(value) => setMethod(value as RefundMethod)} options={REFUND_METHODS.map((value) => ({ value, label: t(`method.${value}`) }))} />
        </FormField>
        <FormField id="refund-reason-code" label={t("refund.reasonCode")}>
          <Select aria-label={t("refund.reasonCode")} dir={i18n.dir()} value={reasonCode} onValueChange={setReasonCode} options={REFUND_REASONS.map((value) => ({ value, label: t(`refundReason.${value}`) }))} />
        </FormField>
      </div>
      {needsCustomer(method) && !order.customer_id && <InfoBanner tone="warning" title={t("refund.customerNeeded")} />}
      {needsReference(method) && (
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
