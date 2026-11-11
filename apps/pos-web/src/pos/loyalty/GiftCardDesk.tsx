import { useState } from "react";

import { KeyRound, Printer, WifiOff } from "lucide-react";

import { useQuery } from "@tanstack/react-query";

import { i18n, useTranslation } from "@onsetway/i18n";

import { Badge, Button, FormField, InfoBanner, Input, SegmentedControl, Select, toast } from "@onsetway/ui";

import { formatMoney, milliToString, parseAmount } from "../money";

import { isNetworkFailure, isOfflineNow, useSync } from "../offline/sync-store";

import { createIdempotencyKey } from "../pos-api";

import { usePos } from "../pos-context";

import { errorMessage } from "../pos-errors";

import { printGiftCardSlip } from "../print";

import { SheetFrame } from "../SheetFrame";

import { giftCardBalance, listCardTypes, reloadGiftCard, scanGiftCard, sellGiftCard, type CardBalance, type IssuedCard } from "./loyalty-api";

import { cardNumberOk, cleanCardNumber, GIFT_SALE_METHODS, type GiftSaleMethod } from "./loyalty-logic";

type Mode = "balance" | "sell" | "reload";

/*
 * The full number + PIN once, right after the
 * sale (LOY §0): print it now.
 */
function Issued({ issued, currency }: { issued: IssuedCard; currency: string }) {
  const { t } = useTranslation("pos/pos");
  const number = (issued.card.card_number ?? "").replace(/\s+/g, "").match(/.{1,4}/g)?.join(" ") ?? issued.card.masked_number ?? "—";

  return (
    <div className="space-y-3 rounded-2xl border-2 border-success/40 bg-success/5 p-4">
      <p className="type-body-sm font-semibold text-fg">{t("giftDesk.issuedTitle")}</p>
      <bdi dir="ltr" className="block font-mono text-xl font-bold tabular-nums text-fg">{number}</bdi>
      {issued.pin ? (
        <bdi dir="ltr" className="inline-flex items-center gap-2 font-mono text-2xl font-bold tracking-widest text-fg">
          <KeyRound aria-hidden="true" className="size-5 text-brand-primary" />
          {issued.pin}
        </bdi>
      ) : (
        <p className="type-caption text-fg-secondary">{t(issued.duplicate ? "giftDesk.pinShownBefore" : "giftDesk.noPin")}</p>
      )}
      <p className="type-body-sm text-fg">{t("giftDesk.balance", { amount: formatMoney(issued.card.balance, currency, i18n.language) })}</p>
      <InfoBanner tone="warning" title={t("giftDesk.onceWarning")} />
      <Button
        variant="outline"
        className="w-full rounded-xl"
        onClick={() =>
          printGiftCardSlip({
            title: t("giftDesk.issuedTitle"),
            number,
            pin: issued.pin ?? null,
            balance: t("giftDesk.balance", { amount: formatMoney(issued.card.balance, currency, i18n.language) }),
            note: t("giftDesk.onceWarning"),
            dir: i18n.dir() === "rtl" ? "rtl" : "ltr",
          })
        }
      >
        <Printer aria-hidden="true" className="size-4" />
        {t("giftDesk.print")}
      </Button>
    </div>
  );
}

/*
 * ==========================================
 * GIFT CARDS AT THE COUNTER (LOY §5.2, §6)
 * ==========================================
 *
 * Check a balance, sell a new card, or top one
 * up. Selling from inside an order isn't wired
 * (§6), so this is a standalone sale on this
 * till (cash needs the open shift). Never
 * offline.
 */
export function GiftCardDesk({ currency, onClose }: { currency: string; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  useSync();
  const offline = isOfflineNow();
  const money = (value: string | bigint | null) => formatMoney(value, currency, i18n.language);
  const [mode, setMode] = useState<Mode>("balance");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [card, setCard] = useState<CardBalance | null>(null);
  const [typeId, setTypeId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<GiftSaleMethod>("cash");
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<IssuedCard | null>(null);
  const [key, setKey] = useState(createIdempotencyKey);
  const types = useQuery({ queryKey: ["pos", "gift-card-types"], queryFn: listCardTypes, enabled: mode === "sell" && !offline, staleTime: 60_000, retry: false });
  const type = (types.data ?? []).find((row) => row.id === typeId);
  const amountMilli = parseAmount(amount);

  const fail = (error: unknown) => {
    if (!isNetworkFailure(error)) setKey(createIdempotencyKey());
    toast.error(errorMessage(error));
  };

  /*
   * A scanner types the code and Enter: that
   * read goes to GET /gift-cards/scan/:code.
   */
  const check = async (scanned = false) => {
    if (!cardNumberOk(code)) return;

    setBusy(true);

    try {
      setCard(await (scanned ? scanGiftCard : giftCardBalance)(cleanCardNumber(code), pin.trim() || undefined));
    } catch (error) {
      setCard(null);
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const saleBody = () => ({ amount: milliToString(amountMilli ?? 0n), method, branch_id: pos.branchId, terminal_id: pos.terminal.id });

  const sell = async () => {
    setBusy(true);

    try {
      const result = await sellGiftCard({ ...saleBody(), type_id: typeId }, key);

      setKey(createIdempotencyKey());
      setIssued(result);
      toast.success(t("giftDesk.sold"));
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const reload = async () => {
    if (!card) return;

    setBusy(true);

    try {
      const result = await reloadGiftCard(card.card_id, saleBody(), key);

      setKey(createIdempotencyKey());
      setCard({ ...card, balance: result.card.balance, status: result.card.status });
      setAmount("");
      toast.success(t("giftDesk.reloaded", { amount: money(result.card.balance) }));
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const reset = (next: Mode) => {
    setMode(next);
    setCard(null);
    setIssued(null);
    setAmount("");
  };

  const cardFields = (
    <>
      <FormField id="desk-code" label={t("loyalty.cardNumber")} description={t("loyalty.scanHint")} error={code && !cardNumberOk(code) ? t("loyalty.errors.cardNumber") : undefined}>
        <Input
          dir="ltr"
          inputMode="numeric"
          autoComplete="off"
          maxLength={48}
          value={code}
          onChange={(event) => { setCode(event.target.value); setCard(null); }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void check(true);
            }
          }}
          className="h-12 text-lg font-semibold"
        />
      </FormField>
      <FormField id="desk-pin" label={t("loyalty.cardPin")}>
        <Input type="password" dir="ltr" inputMode="numeric" autoComplete="off" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value)} />
      </FormField>
      <Button variant="outline" className="w-full rounded-xl" disabled={!cardNumberOk(code)} isLoading={busy && !card} onClick={() => void check()}>
        {t("loyalty.checkBalance")}
      </Button>
      {card && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-muted p-4">
          <span className="min-w-0">
            <bdi dir="ltr" className="block font-mono type-body-sm text-fg">{card.masked_number}</bdi>
            <Badge variant={card.status === "active" || card.status === "partially_used" ? "success" : "warning"}>{t(`loyalty.cardStatus.${card.status}`, { defaultValue: t("loyalty.cardStatus.other") })}</Badge>
          </span>
          <span className="text-xl font-bold text-fg" dir="ltr">{money(card.balance)}</span>
        </div>
      )}
    </>
  );

  const payFields = (
    <>
      <FormField id="desk-amount" label={t("pay.amount")} description={type?.min_amount || type?.max_amount ? t("giftDesk.limits", { min: type.min_amount ? money(type.min_amount) : "—", max: type.max_amount ? money(type.max_amount) : "—" }) : undefined}>
        <Input inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} className="h-14 text-2xl font-bold" />
      </FormField>
      <SegmentedControl aria-label={t("panel.method")} dir={i18n.dir()} value={method} onValueChange={(value) => setMethod(value as GiftSaleMethod)} options={GIFT_SALE_METHODS.map((value) => ({ value, label: t(`method.${value}`) }))} />
      {method === "cash" && !pos.canSell && <InfoBanner tone="warning" title={t("giftDesk.needsShift")} />}
    </>
  );

  const amountOk = amountMilli !== null && amountMilli > 0n && (method !== "cash" || pos.canSell);

  return (
    <SheetFrame title={t("giftDesk.title")} description={t("giftDesk.hint")} onClose={onClose}>
      {offline ? (
        <InfoBanner tone="warning" icon={<WifiOff aria-hidden="true" className="size-4" />} title={t("loyalty.offline")} />
      ) : (
        <div className="space-y-4">
          <SegmentedControl aria-label={t("giftDesk.title")} dir={i18n.dir()} value={mode} onValueChange={(value) => reset(value as Mode)} options={(["balance", "sell", "reload"] as const).map((value) => ({ value, label: t(`giftDesk.modes.${value}`) }))} />

          {mode === "balance" && cardFields}

          {mode === "sell" &&
            (issued ? (
              <>
                <Issued issued={issued} currency={currency} />
                <Button className="w-full rounded-xl" onClick={() => reset("sell")}>
                  {t("giftDesk.sellAnother")}
                </Button>
              </>
            ) : (
              <>
                <FormField id="desk-type" label={t("giftDesk.type")}>
                  <Select
                    aria-label={t("giftDesk.type")}
                    dir={i18n.dir()}
                    value={typeId || undefined}
                    placeholder={t("giftDesk.chooseType")}
                    onValueChange={(value) => {
                      const picked = (types.data ?? []).find((row) => row.id === value);

                      setTypeId(value);
                      if (picked?.face_value) setAmount(Number(picked.face_value).toFixed(3));
                    }}
                    options={(types.data ?? []).map((row) => ({ value: row.id, label: row.name }))}
                  />
                </FormField>
                {payFields}
                <Button size="touch" className="w-full rounded-xl text-lg" disabled={!typeId || !amountOk} isLoading={busy} onClick={() => void sell()}>
                  {t("giftDesk.sell", { amount: amountMilli ? money(amountMilli) : "" })}
                </Button>
              </>
            ))}

          {mode === "reload" && (
            <>
              {cardFields}
              {card && (
                <>
                  {payFields}
                  <Button size="touch" className="w-full rounded-xl text-lg" disabled={!amountOk} isLoading={busy} onClick={() => void reload()}>
                    {t("giftDesk.reload", { amount: amountMilli ? money(amountMilli) : "" })}
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      )}
    </SheetFrame>
  );
}
