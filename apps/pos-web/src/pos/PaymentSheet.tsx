import {
  useState,
  type ReactNode,
} from "react";

import {
  Banknote,
  BookUser,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Smartphone,
  Wallet,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  changeFor,
  formatMoney,
  isSettled,
  milliToNumber,
  parseAmount,
  toMilli,
} from "./money";

import {
  canPayOffline,
  smartClose,
  smartPay,
  type PayResult,
} from "./offline/offline-actions";

import {
  isOfflineNow,
} from "./offline/sync-store";

import type {
  OrderControls,
} from "./order-types";

import {
  createIdempotencyKey,
  reversePayment,
  type NewPayment,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  PAYMENT_METHODS,
  allowsTip,
  isEditable,
  leftToPay,
  needsCustomer,
  needsReference,
} from "./pos-logic";

import type {
  OrderDetail,
  PaymentMethod,
} from "./pos-types";

import {
  showPayStockError,
} from "./pos-errors";

import {
  SheetFrame,
} from "./SheetFrame";

import {
  usePrintInvoice,
} from "./use-print-invoice";

import {
  posPrinter,
} from "./printer-settings";

import {
  LoyaltyPaySheet,
  LoyaltyPayTiles,
  type LoyaltyPayKind,
} from "./loyalty/LoyaltyPaySheet";

import {
  HouseAccountNotice,
} from "./sales/HouseAccountNotice";

import {
  BlacklistPayNotice,
} from "./BlacklistPayNotice";

/*
 * ==========================================
 * PAYMENT (§6.1, addendum §3–§4, CRM §5)
 * ==========================================
 *
 * Cash: the amount is what the guest hands
 * over; the server applies min(amount, left)
 * and returns change_given. Others can't pay
 * more than what's left. The first payment
 * freezes the bill; the last one issues the
 * invoice by itself.
 */
const METHOD_ICONS: Record<PaymentMethod, ReactNode> = {
  cash: <Banknote aria-hidden="true" className="size-6" />,
  card: <CreditCard aria-hidden="true" className="size-6" />,
  wallet: <Smartphone aria-hidden="true" className="size-6" />,
  bank_transfer: <Building2 aria-hidden="true" className="size-6" />,
  cheque: <FileText aria-hidden="true" className="size-6" />,
  on_account: <BookUser aria-hidden="true" className="size-6" />,
  credit: <Wallet aria-hidden="true" className="size-6" />,
};

/*
 * Quick cash buttons: exact, then the next
 * round notes.
 */
function quickCash(left: bigint): bigint[] {
  const out = new Set<bigint>([left]);

  for (const step of [1000n, 5000n, 10_000n, 20_000n, 50_000n]) {
    const up = ((left + step - 1n) / step) * step;

    if (up > left) out.add(up);
  }

  return [...out].sort((a, b) => (a < b ? -1 : 1)).slice(0, 5);
}

export function PaymentSheet({ order, ctl, method: initial, shareId, shareAmount, onClose }: { order: OrderDetail; ctl: OrderControls; method: PaymentMethod; shareId?: string; shareAmount?: string; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const { print, printProvisional } = usePrintInvoice();
  const language = i18n.language;
  const currency = order.currency_code;
  const money = (value: bigint | string | null | undefined) => formatMoney(value ?? null, currency, language);
  const offline = isOfflineNow();
  const left = leftToPay(order, ctl.payments?.paid);
  const target = shareAmount ? toMilli(shareAmount) : left;
  const [method, setMethod] = useState<PaymentMethod>(offline && !canPayOffline(initial) ? "cash" : initial);
  const [amount, setAmount] = useState(() => (target && target > 0n ? milliToNumber(target).toFixed(3) : ""));
  const [reference, setReference] = useState("");
  const [cheque, setCheque] = useState({ no: "", bank: "", due: "", drawer: "" });
  const [withTip, setWithTip] = useState(false);
  const [tip, setTip] = useState("");
  const [key, setKey] = useState(createIdempotencyKey);
  const [done, setDone] = useState<PayResult | null>(null);
  const [loyaltyPay, setLoyaltyPay] = useState<LoyaltyPayKind | null>(null);

  const amountMilli = parseAmount(amount);
  const tipMilli = withTip && allowsTip(method) ? parseAmount(tip) : null;
  const needsCustomerFirst = needsCustomer(method) && !order.customer_id;
  const chequeOk = method !== "cheque" || (cheque.no.trim() && cheque.bank.trim().length >= 2 && /^\d{4}-\d{2}-\d{2}$/.test(cheque.due));
  const referenceOk = !needsReference(method) || reference.trim().length >= 3;
  const valid = amountMilli !== null && amountMilli > 0n && chequeOk && referenceOk && !needsCustomerFirst && (!withTip || tipMilli !== null) && !(offline && !canPayOffline(method));
  const change = method === "cash" ? changeFor(amountMilli, target) : 0n;

  const submit = async () => {
    if (!valid || amountMilli === null) return;

    const body: NewPayment = {
      terminal_id: pos.terminal.id,
      method,
      amount: milliToNumber(amountMilli),
      ...(tipMilli && tipMilli > 0n ? { tip_amount: milliToNumber(tipMilli), tip_user_id: pos.operator.userId } : {}),
      ...(needsReference(method) ? { reference: reference.trim() } : {}),
      ...(method === "cheque" ? { cheque_no: cheque.no.trim(), bank_name: cheque.bank.trim(), due_date: cheque.due, drawer_name: cheque.drawer.trim() || undefined } : {}),
      ...(shareId ? { share_id: shareId } : {}),
    };

    await ctl.run("pay", (approval) => smartPay(order, ctl.payments, body, key, approval), {
      onResult: (result) => {
        ctl.apply(result.order);
        ctl.setPayments(order.id, result.payments);
        setDone(result);

        if (!result.provisional) ctl.refetchPayments();

        // Device → Printer and paper: print the receipt as soon as it is paid.
        if (result.order.status === "paid" && posPrinter().autoPrint) {
          if (result.provisional) printProvisional(result.order, result.payments);
          else void print(result.order.id, result.order.tracker_token);
        }
      },
      // P1 §1: not enough stock for the unsent items — nothing was paid
      onError: showPayStockError,
    });

    setKey(createIdempotencyKey());
  };

  if (loyaltyPay && !done) {
    return <LoyaltyPaySheet order={order} ctl={ctl} kind={loyaltyPay} shareId={shareId} shareAmount={shareAmount} onBack={() => setLoyaltyPay(null)} onClose={onClose} />;
  }

  if (done) {
    const paid = done.order.status === "paid";
    const changeGiven = toMilli(done.change);

    return (
      <SheetFrame
        title={paid ? t("pay.paidTitle") : t("pay.partTitle")}
        onClose={onClose}
        footer={
          <>
            {paid && (
              <Button variant="outline" onClick={() => void (done.provisional ? printProvisional(done.order, done.payments) : print(done.order.id, done.order.tracker_token))}>
                {done.provisional ? t("offline.printProvisional") : t("panel.print")}
              </Button>
            )}
            {paid ? (
              <Button
                size="lg"
                className="rounded-xl"
                onClick={() =>
                  void ctl.run("close", () => smartClose(done.order), {
                    onResult: () => {
                      onClose();
                      pos.openOrder(null);
                    },
                  })
                }
              >
                {t("panel.closeOrder")}
              </Button>
            ) : (
              <Button size="lg" className="rounded-xl" onClick={onClose}>
                {t("common.done")}
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <CheckCircle2 aria-hidden="true" className="size-14 text-success" />
          {changeGiven !== null && changeGiven > 0n && (
            <>
              <p className="type-body text-fg-secondary">{t("pay.changeGiven")}</p>
              <p className="text-4xl font-bold text-fg" dir="ltr">
                {money(changeGiven)}
              </p>
            </>
          )}
          {!paid && <p className="type-body text-fg">{t("pay.leftNow", { amount: money(leftToPay(done.order, done.payments.paid)) })}</p>}
          {done.provisional && <InfoBanner tone="warning" title={t("offline.paymentQueued")} description={t("offline.changeProvisional")} />}
        </div>
      </SheetFrame>
    );
  }

  return (
    <SheetFrame
      title={shareId ? t("pay.shareTitle") : t("pay.title")}
      description={t("pay.left", { amount: money(target) })}
      onClose={onClose}
      footer={
        <Button size="touch" className="w-full rounded-xl text-lg" disabled={!valid} isLoading={ctl.busy === "pay"} onClick={() => void submit()}>
          {t("pay.confirm", { amount: amountMilli ? money(amountMilli) : "" })}
        </Button>
      }
    >
      {offline && <InfoBanner tone="warning" title={t("offline.payLimited")} />}

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t("panel.method")}>
        {PAYMENT_METHODS.map((value) => {
          const blocked = offline && !canPayOffline(value);

          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={method === value}
              disabled={blocked}
              onClick={() => setMethod(value)}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 px-1 type-caption font-medium transition-colors disabled:opacity-40 ${
                method === value ? "border-brand-primary bg-brand-soft text-brand-primary" : "border-border bg-surface text-fg-secondary hover:bg-surface-muted"
              }`}
            >
              {METHOD_ICONS[value]}
              {t(`method.${value}`)}
            </button>
          );
        })}
      </div>

      <LoyaltyPayTiles disabled={offline} onPick={setLoyaltyPay} />

      {needsCustomerFirst && (
        <InfoBanner
          tone="warning"
          title={t("pay.customerNeeded")}
          action={
            <Button size="sm" variant="outline" onClick={() => ctl.open({ kind: "customer" })}>
              {t("panel.addCustomer")}
            </Button>
          }
        />
      )}

      <HouseAccountNotice method={method} offline={offline} hasCustomer={Boolean(order.customer_id)} />
      <BlacklistPayNotice customerId={order.customer_id} method={method} />

      <FormField id="pay-amount" label={method === "cash" ? t("pay.tendered") : t("pay.amount")} description={shareId ? t("pay.shareFixed") : undefined}>
        <Input inputMode="decimal" dir="ltr" readOnly={Boolean(shareId)} value={amount} onChange={(event) => setAmount(event.target.value)} className="h-14 text-2xl font-bold" />
      </FormField>

      {method === "cash" && target !== null && target > 0n && !shareId && (
        <div className="flex flex-wrap gap-2">
          {quickCash(target).map((value) => (
            <Button key={String(value)} variant="outline" className="rounded-xl" onClick={() => setAmount(milliToNumber(value).toFixed(3))}>
              <span dir="ltr">{money(value)}</span>
            </Button>
          ))}
        </div>
      )}

      {method === "cash" && change > 0n && (
        <div className="flex items-center justify-between rounded-2xl bg-success/10 p-4">
          <span className="type-body font-medium text-fg">{t("pay.change")}</span>
          <span className="text-2xl font-bold text-success" dir="ltr">
            {money(change)}
          </span>
        </div>
      )}

      {needsReference(method) && (
        <FormField id="pay-reference" label={t("pay.reference")} required>
          <Input maxLength={100} value={reference} onChange={(event) => setReference(event.target.value)} />
        </FormField>
      )}

      {method === "cheque" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="cheque-no" label={t("pay.chequeNo")} required>
            <Input maxLength={40} value={cheque.no} onChange={(event) => setCheque({ ...cheque, no: event.target.value })} />
          </FormField>
          <FormField id="cheque-bank" label={t("pay.bank")} required>
            <Input maxLength={100} value={cheque.bank} onChange={(event) => setCheque({ ...cheque, bank: event.target.value })} />
          </FormField>
          <FormField id="cheque-due" label={t("pay.dueDate")} required>
            <Input type="date" value={cheque.due} onChange={(event) => setCheque({ ...cheque, due: event.target.value })} />
          </FormField>
          <FormField id="cheque-drawer" label={t("pay.drawer")}>
            <Input maxLength={150} value={cheque.drawer} onChange={(event) => setCheque({ ...cheque, drawer: event.target.value })} />
          </FormField>
        </div>
      )}

      {allowsTip(method) && (
        <div className="space-y-2 rounded-2xl border border-border p-3">
          <label className="flex items-center justify-between gap-3 type-label text-fg">
            {t("pay.addTip")}
            <Switch checked={withTip} onCheckedChange={setWithTip} />
          </label>
          {withTip && (
            <Input aria-label={t("pay.tip")} inputMode="decimal" dir="ltr" value={tip} placeholder={t("pay.tip")} onChange={(event) => setTip(event.target.value)} />
          )}
          <p className="type-caption text-fg-secondary">{t("pay.tipHint")}</p>
        </div>
      )}
    </SheetFrame>
  );
}

/*
 * Payments so far; reverse one before the
 * invoice (§8). After the invoice: refund.
 */
export function PaymentsSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const language = i18n.language;
  const [reversing, setReversing] = useState<{ id: string; reason: string } | null>(null);
  const items = ctl.payments?.items ?? [];
  const canReverse = isEditable(order.status) && !ctl.lockedByOther;

  return (
    <SheetFrame title={t("payments.title")} description={t("payments.paid", { amount: formatMoney(ctl.payments?.paid ?? "0", order.currency_code, language) })} onClose={onClose}>
      {items.length === 0 ? (
        <EmptyState title={t("payments.none")} />
      ) : (
        <ul className="space-y-2">
          {items.map((payment) => (
            <li key={payment.id} className="space-y-2 rounded-xl border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="type-body-sm font-semibold text-fg">{t(`method.${payment.method}`)}</span>
                <span className="type-body-sm font-semibold text-fg" dir="ltr">
                  {formatMoney(payment.amount, order.currency_code, language)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
                <Badge variant={payment.status === "completed" ? "success" : "neutral"}>{t(`paymentStatus.${payment.status}`)}</Badge>
                {payment.change_given && Number(payment.change_given) > 0 && <span>{t("payments.change", { amount: formatMoney(payment.change_given, order.currency_code, language) })}</span>}
                {payment.tip_amount && Number(payment.tip_amount) > 0 && <span>{t("payments.tip", { amount: formatMoney(payment.tip_amount, order.currency_code, language) })}</span>}
                {payment.id.startsWith("local-") && <Badge variant="warning">{t("offline.notSynced")}</Badge>}
              </div>
              {canReverse && payment.status === "completed" && payment.method !== "cheque" && !payment.id.startsWith("local-") && (
                reversing?.id === payment.id ? (
                  <div className="flex flex-wrap gap-2">
                    <Input aria-label={t("payments.reason")} placeholder={t("payments.reason")} maxLength={300} value={reversing.reason} onChange={(event) => setReversing({ id: payment.id, reason: event.target.value })} className="min-w-40 flex-1" />
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={reversing.reason.trim().length < 3}
                      isLoading={ctl.busy === "reverse"}
                      onClick={() =>
                        void ctl.run("reverse", (approval) => reversePayment(order.id, payment.id, { terminal_id: pos.terminal.id, reason: reversing.reason.trim() }, approval), {
                          onResult: () => {
                            setReversing(null);
                            ctl.refetchPayments();
                            toast.success(t("payments.reversed"));
                          },
                        })
                      }
                    >
                      {t("payments.reverse")}
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setReversing({ id: payment.id, reason: "" })}>
                    {t("payments.reverse")}
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      )}
      {isSettled(leftToPay(order, ctl.payments?.paid)) || <p className="type-caption text-fg-secondary">{t("payments.reverseHint")}</p>}
    </SheetFrame>
  );
}
