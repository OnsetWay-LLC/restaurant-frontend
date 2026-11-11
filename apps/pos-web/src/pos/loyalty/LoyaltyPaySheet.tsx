import { useState } from "react";

import { ArrowLeft, Coins, CreditCard, PlugZap, WifiOff } from "lucide-react";

import { useQuery } from "@tanstack/react-query";

import { i18n, useTranslation } from "@onsetway/i18n";

import { Badge, Button, FormField, InfoBanner, Input, toast } from "@onsetway/ui";

import { formatMoney, milliToNumber, milliToString, parseAmount, toMilli } from "../money";

import { isNetworkFailure, isOfflineNow, useSync } from "../offline/sync-store";

import type { OrderControls } from "../order-types";

import { createIdempotencyKey } from "../pos-api";

import { usePos } from "../pos-context";

import { errorCode, errorMessage, showPayStockError } from "../pos-errors";

import { leftToPay } from "../pos-logic";

import type { OrderDetail, PaymentResult } from "../pos-types";

import { SheetFrame } from "../SheetFrame";

import { giftCardBalance, payWithGiftCard, payWithPoints, previewRedemption, scanGiftCard, type CardBalance } from "./loyalty-api";

import { cardNumberOk, cleanCardNumber, giftCardCharge, giftPaymentBody, isNotWired, last4Ok, pointsPaymentBody, pointsProblem, pointsValue, roundDown } from "./loyalty-logic";

export type LoyaltyPayKind = "points" | "gift";

/*
 * Two extra tiles on the payment sheet: points
 * and gift card. They open LoyaltyPaySheet.
 */
export function LoyaltyPayTiles({ disabled, onPick }: { disabled?: boolean; onPick: (kind: LoyaltyPayKind) => void }) {
  const { t } = useTranslation("pos/pos");

  return (
    <div className="grid grid-cols-2 gap-2">
      {(["points", "gift"] as const).map((kind) => (
        <button
          key={kind}
          type="button"
          disabled={disabled}
          onClick={() => onPick(kind)}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-surface px-2 type-caption font-medium text-fg-secondary transition-colors hover:border-brand-primary hover:text-brand-primary disabled:opacity-40"
        >
          {kind === "points" ? <Coins aria-hidden="true" className="size-5" /> : <CreditCard aria-hidden="true" className="size-5" />}
          {t(kind === "points" ? "method.loyalty_points" : "method.gift_card")}
        </button>
      ))}
    </div>
  );
}

function NotWired() {
  const { t } = useTranslation("pos/pos");

  return <InfoBanner tone="info" icon={<PlugZap aria-hidden="true" className="size-4" />} title={t("loyalty.notWired")} description={t("loyalty.notWiredHint")} />;
}

function Offline() {
  const { t } = useTranslation("pos/pos");

  return <InfoBanner tone="warning" icon={<WifiOff aria-hidden="true" className="size-4" />} title={t("loyalty.offline")} />;
}

/*
 * A payment answer: refresh the order and the
 * payments; paid → close the sheet.
 */
function useApplyPayment(order: OrderDetail, ctl: OrderControls, onBack: () => void, onClose: () => void) {
  const { t } = useTranslation("pos/pos");

  return (result: PaymentResult & { remaining_to_pay?: string }) => {
    if (result?.order) ctl.apply(result.order);
    if (result?.items) ctl.setPayments(order.id, result);
    ctl.refetchPayments();

    if (result?.order?.status === "paid") {
      toast.success(t("pay.paidTitle"));
      onClose();
    } else {
      const left = result?.remaining_to_pay ?? null;

      toast.success(left && Number(left) > 0 ? t("loyalty.partPaid", { amount: formatMoney(left, order.currency_code, i18n.language) }) : t("pay.partTitle"));
      onBack();
    }
  };
}

function PointsPanel({ order, ctl, target, shareId, onBack, onClose }: { order: OrderDetail; ctl: OrderControls; target: bigint; shareId?: string; onBack: () => void; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const language = i18n.language;
  const money = (value: bigint | string | null) => formatMoney(value, order.currency_code, language);
  const applyPayment = useApplyPayment(order, ctl, onBack, onClose);
  const [notWired, setNotWired] = useState(false);
  const [points, setPoints] = useState("");
  const [pin, setPin] = useState("");
  const [last4, setLast4] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [key, setKey] = useState(createIdempotencyKey);
  const customerId = order.customer_id;
  const preview = useQuery({
    queryKey: ["pos", "loyalty-preview", order.id, customerId, milliToString(target)],
    queryFn: () => previewRedemption({ customer_id: customerId!, branch_id: pos.branchId, order_id: order.id, bill_remaining: milliToString(target) }),
    enabled: Boolean(customerId) && target > 0n,
    retry: false,
  });
  const data = preview.data ?? null;
  const previewNotWired = preview.isError && isNotWired(preview.error);
  const problem = pointsProblem(points, data);
  const count = problem ? 0 : Number(points);
  const rawValue = data ? pointsValue(count, data.points_per_unit) : 0n;
  const maxValue = data ? (toMilli(data.max_value) ?? rawValue) : rawValue;
  const value = rawValue > maxValue ? maxValue : rawValue > target ? target : rawValue;
  const valid = Boolean(data?.allowed) && !problem && value > 0n && last4Ok(last4) && !notWired && !blocked;

  if (!customerId) {
    return (
      <InfoBanner
        tone="warning"
        title={t("loyalty.customerNeeded")}
        action={
          <Button size="sm" variant="outline" onClick={() => ctl.open({ kind: "customer" })}>
            {t("panel.addCustomer")}
          </Button>
        }
      />
    );
  }

  if (notWired || previewNotWired) return <NotWired />;

  if (preview.isError) return <InfoBanner tone="danger" title={errorMessage(preview.error)} action={<Button size="sm" variant="outline" onClick={() => void preview.refetch()}>{t("loyalty.retry")}</Button>} />;

  if (!data) return <p className="type-body-sm text-fg-secondary">{t("loyalty.checking")}</p>;

  const max = roundDown(Math.min(data.max_points, data.usable_points || data.max_points), data.redeem_multiple);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-muted p-4 type-body-sm">
        <span className="text-fg-secondary">{t("loyalty.balance")}</span>
        <span className="text-end font-semibold tabular-nums text-fg">{data.balance.toLocaleString(language)}</span>
        <span className="text-fg-secondary">{t("loyalty.usableNow")}</span>
        <span className="text-end font-semibold tabular-nums text-fg">{t("loyalty.upTo", { points: max.toLocaleString(language), amount: money(data.max_value) })}</span>
        {data.redeem_multiple > 1 && (
          <>
            <span className="text-fg-secondary">{t("loyalty.multiple")}</span>
            <span className="text-end tabular-nums text-fg">{data.redeem_multiple.toLocaleString(language)}</span>
          </>
        )}
      </div>

      {!data.allowed && (
        <InfoBanner
          tone="warning"
          title={t("loyalty.notAllowed")}
          description={data.reasons.map((reason) => (i18n.exists(`errors:server.${reason.code}`) ? i18n.t(`errors:server.${reason.code}`) : (reason.message ?? reason.code))).join(" · ") || undefined}
        />
      )}

      {data.allowed && (
        <>
          <FormField id="loy-points" label={t("loyalty.points")} error={points && problem ? t(problem, { min: data.min_redeem_points, multiple: data.redeem_multiple, max }) : undefined}>
            <div className="flex gap-2">
              <Input inputMode="numeric" dir="ltr" value={points} onChange={(event) => setPoints(event.target.value.replace(/\D/g, ""))} className="h-14 flex-1 text-2xl font-bold" />
              <Button variant="outline" className="h-14 rounded-xl" disabled={max <= 0} onClick={() => setPoints(String(max))}>
                {t("loyalty.useMax")}
              </Button>
            </div>
          </FormField>
          {value > 0n && (
            <div className="flex items-center justify-between rounded-2xl bg-success/10 p-4">
              <span className="type-body font-medium text-fg">{t("loyalty.worth")}</span>
              <span className="text-2xl font-bold text-success" dir="ltr">
                {money(value)}
              </span>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="loy-pin" label={t("loyalty.pin")} description={t("loyalty.identityHint")}>
              <Input type="password" inputMode="numeric" dir="ltr" autoComplete="off" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value)} />
            </FormField>
            <FormField id="loy-last4" label={t("loyalty.phoneLast4")} error={last4Ok(last4) ? undefined : t("loyalty.errors.last4")}>
              <Input inputMode="numeric" dir="ltr" maxLength={4} value={last4} onChange={(event) => setLast4(event.target.value.replace(/\D/g, ""))} />
            </FormField>
          </div>
          {blocked && <InfoBanner tone="danger" title={i18n.t("errors:server.LOY_ORDER_BLOCKED")} />}
          <Button
            size="touch"
            className="w-full rounded-xl text-lg"
            disabled={!valid}
            isLoading={ctl.busy === "loyalty-pay"}
            onClick={() =>
              void ctl
                .run("loyalty-pay", (approval) => payWithPoints(order.id, pointsPaymentBody({ terminalId: pos.terminal.id, points: count, value, identity: { pin, phone_last4: last4 }, shareId }), key, approval), {
                  onResult: (result) => {
                    setKey(createIdempotencyKey());
                    applyPayment(result);
                  },
                  onError: (error) => {
                    // same key on a retry after a lost answer; a real answer = new operation
                    if (!isNetworkFailure(error)) setKey(createIdempotencyKey());

                    if (isNotWired(error)) {
                      setNotWired(true);
                      return true;
                    }

                    // P1 §4: 3 wrong tries — points are blocked for this order
                    if (errorCode(error) === "LOY_ORDER_BLOCKED") setBlocked(true);

                    return showPayStockError(error);
                  },
                })
            }
          >
            {t("loyalty.payPoints", { amount: value > 0n ? money(value) : "" })}
          </Button>
        </>
      )}
    </div>
  );
}

function GiftPanel({ order, ctl, target, shareId, onBack, onClose }: { order: OrderDetail; ctl: OrderControls; target: bigint; shareId?: string; onBack: () => void; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const language = i18n.language;
  const money = (value: bigint | string | null) => formatMoney(value, order.currency_code, language);
  const applyPayment = useApplyPayment(order, ctl, onBack, onClose);
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [card, setCard] = useState<CardBalance | null>(null);
  const [checking, setChecking] = useState(false);
  const [amount, setAmount] = useState("");
  const [notWired, setNotWired] = useState(false);
  const [key, setKey] = useState(createIdempotencyKey);
  const charge = card ? giftCardCharge(target, card.balance) : 0n;
  const amountMilli = parseAmount(amount);
  const usable = card && (card.status === "active" || card.status === "partially_used");
  const valid = Boolean(usable) && amountMilli !== null && amountMilli > 0n && amountMilli <= charge && !notWired;

  /*
   * Enter from a scanner = a scan (GET
   * /gift-cards/scan/:code); the button = the
   * balance check. Same answer.
   */
  const check = async (scanned = false) => {
    if (!cardNumberOk(code)) return;

    setChecking(true);

    try {
      const result = await (scanned ? scanGiftCard : giftCardBalance)(cleanCardNumber(code), pin.trim() || undefined);
      const next = giftCardCharge(target, result.balance);

      setCard(result);
      setAmount(next > 0n ? milliToNumber(next).toFixed(3) : "");
    } catch (error) {
      setCard(null);
      // the balance / scan routes are live (§5.2); only paying is being wired (§6)
      toast.error(errorMessage(error));
    } finally {
      setChecking(false);
    }
  };

  if (notWired) return <NotWired />;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <FormField id="gift-code" label={t("loyalty.cardNumber")} description={t("loyalty.scanHint")} error={code && !cardNumberOk(code) ? t("loyalty.errors.cardNumber") : undefined}>
          <Input
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            maxLength={48}
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setCard(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void check(true);
              }
            }}
            className="h-14 text-xl font-semibold"
          />
        </FormField>
        <FormField id="gift-pin" label={t("loyalty.cardPin")}>
          <Input type="password" dir="ltr" inputMode="numeric" autoComplete="off" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value)} className="h-14 sm:w-36" />
        </FormField>
      </div>
      <Button variant="outline" className="w-full rounded-xl" disabled={!cardNumberOk(code)} isLoading={checking} onClick={() => void check()}>
        {t("loyalty.checkBalance")}
      </Button>

      {card && (
        <div className="space-y-2 rounded-2xl bg-surface-muted p-4">
          <div className="flex items-center justify-between gap-2">
            <bdi dir="ltr" className="font-mono type-body-sm text-fg">{card.masked_number}</bdi>
            <Badge variant={usable ? "success" : "warning"}>{t(`loyalty.cardStatus.${card.status}`, { defaultValue: t("loyalty.cardStatus.other") })}</Badge>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="type-body-sm text-fg-secondary">{t("loyalty.cardBalance")}</span>
            <span className="text-xl font-bold text-fg" dir="ltr">{money(card.balance)}</span>
          </div>
          {usable && charge < target && <p className="type-caption text-fg-secondary">{t("loyalty.partialHint", { amount: money(target - charge) })}</p>}
        </div>
      )}

      {usable && (
        <>
          <FormField id="gift-amount" label={t("pay.amount")} error={amountMilli !== null && amountMilli > charge ? t("loyalty.errors.aboveCard", { amount: money(charge) }) : undefined}>
            <Input inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} className="h-14 text-2xl font-bold" />
          </FormField>
          <Button
            size="touch"
            className="w-full rounded-xl text-lg"
            disabled={!valid}
            isLoading={ctl.busy === "gift-pay"}
            onClick={() =>
              void ctl
                .run("gift-pay", (approval) => payWithGiftCard(order.id, giftPaymentBody({ terminalId: pos.terminal.id, code, amount: amountMilli ?? 0n, pin, shareId }), key, approval), {
                  onResult: (result) => {
                    setKey(createIdempotencyKey());
                    applyPayment(result);
                  },
                  onError: (error) => {
                    // same key on a retry after a lost answer; a real answer = new operation
                    if (!isNetworkFailure(error)) setKey(createIdempotencyKey());

                    if (isNotWired(error)) {
                      setNotWired(true);
                      return true;
                    }

                    return showPayStockError(error);
                  },
                })
            }
          >
            {t("loyalty.payCard", { amount: amountMilli ? money(amountMilli) : "" })}
          </Button>
        </>
      )}
    </div>
  );
}

/*
 * ==========================================
 * PAY WITH POINTS / GIFT CARD (LOY §6)
 * ==========================================
 *
 * §6 is "being wired" on the server: planned
 * fields, and a calm "not connected yet" when
 * the server doesn't know them. Never offline.
 */
export function LoyaltyPaySheet({ order, ctl, kind, shareId, shareAmount, onBack, onClose }: { order: OrderDetail; ctl: OrderControls; kind: LoyaltyPayKind; shareId?: string; shareAmount?: string; onBack: () => void; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  useSync();
  const offline = isOfflineNow();
  const left = leftToPay(order, ctl.payments?.paid) ?? 0n;
  const target = shareAmount ? (toMilli(shareAmount) ?? left) : left;

  return (
    <SheetFrame
      title={t(kind === "points" ? "loyalty.pointsTitle" : "loyalty.giftTitle")}
      description={t("pay.left", { amount: formatMoney(target, order.currency_code, i18n.language) })}
      onClose={onClose}
      footer={
        <Button variant="ghost" className="rounded-xl" onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
          {t("loyalty.otherMethods")}
        </Button>
      }
    >
      {offline ? <Offline /> : kind === "points" ? <PointsPanel order={order} ctl={ctl} target={target} shareId={shareId} onBack={onBack} onClose={onClose} /> : <GiftPanel order={order} ctl={ctl} target={target} shareId={shareId} onBack={onBack} onClose={onClose} />}
    </SheetFrame>
  );
}
