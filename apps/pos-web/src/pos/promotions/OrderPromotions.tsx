import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  BadgePercent,
  Gift,
  Lightbulb,
  Loader2,
  Sparkles,
  Ticket,
  WifiOff,
  X,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  IconButton,
  Input,
  toast,
} from "@onsetway/ui";

import {
  formatMoney,
} from "../money";

import {
  isLocalId,
} from "../offline/outbox";

import {
  isNetworkFailure,
  isOfflineNow,
  useSync,
} from "../offline/sync-store";

import {
  errorMessage,
} from "../pos-errors";

import type {
  OrderDetail,
} from "../pos-types";

import {
  applyPromotions,
  listApplications,
  validateCoupon,
} from "./promo-api";

import {
  addCoupon,
  codeProblem,
  hasSavings,
  normalizeCode,
  orderSignature,
  promoMode,
  readPromoResult,
  readValidate,
  refusalText,
  removeCoupon,
  type CouponCheck,
} from "./promo-logic";

import {
  getOrderPromo,
  setOrderPromo,
  useOrderPromo,
} from "./promo-store";

/*
 * ==========================================
 * ORDER PANEL — promotions & coupons (PRM §3)
 * ==========================================
 *
 * The server works the promotions out on the
 * order (apply) whenever the basket changes;
 * the panel shows what applied and the saving.
 * The cashier types or scans a coupon code; a
 * refused code says why in plain words.
 * Offline: no coupons (they need the server);
 * what the server already applied stays on
 * screen as provisional.
 */
const translateCode = (code: string) => (i18n.exists(`errors:server.${code}`) ? i18n.t(`errors:server.${code}`) : null);

export function OrderPromotions({
  order,
  editable,
  currency,
}: {
  order: OrderDetail;
  editable: boolean;
  currency: string;
}) {
  const { t } = useTranslation("pos/pos");
  const language = i18n.language;
  const sync = useSync();
  const offline = !sync.online || (typeof navigator !== "undefined" && !navigator.onLine);
  const memo = useOrderPromo(order.id);
  const local = isLocalId(order.id) || Boolean(order.provisional);
  const hasLines = order.lines.some((line) => line.status === "active");
  const mode = promoMode({ orderId: order.id, offline, local, hasLines, editable });
  const signature = orderSignature(order);
  const [busy, setBusy] = useState<"apply" | "check" | null>(null);
  const [entering, setEntering] = useState(false);
  const [code, setCode] = useState("");
  const [refusal, setRefusal] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const money = (value: string) => formatMoney(value, currency, language);

  const reasonOf = (check: CouponCheck) => refusalText(check, language, translateCode, t("promo.refused"));

  /*
   * Apply with these coupons; a coupon the
   * engine refuses is dropped and explained.
   */
  const runApply = async (coupons: string[]) => {
    const summary = readPromoResult(await applyPromotions(order.id, { coupon_codes: coupons }), language);
    const refused = summary.coupons.filter((check) => !check.valid && coupons.includes(check.code));

    setOrderPromo(order.id, { last: summary, coupons: coupons.filter((each) => !refused.some((check) => check.code === each)) });
    setFailed(false);

    return refused;
  };

  const refusalFrom = (error: unknown, typed: string): string => {
    if (isNetworkFailure(error)) return t("offline.needsServer");

    const check = readValidate(toApiError(error).data, typed);

    return check.reasonCode || check.messageAr ? reasonOf(check) : errorMessage(error);
  };

  /*
   * The basket changed → work the promotions
   * out again (debounced). Paid / closed orders
   * only read what was applied.
   */
  useEffect(() => {
    if (mode !== "live" && mode !== "readonly") return undefined;

    if (timer.current) clearTimeout(timer.current);

    timer.current = setTimeout(() => {
      const coupons = getOrderPromo(order.id).coupons;
      const request = mode === "live" ? runApply(coupons) : listApplications(order.id).then((raw) => setOrderPromo(order.id, { last: readPromoResult(raw, language) }));

      setBusy((current) => current ?? "apply");
      void request
        .then((refused) => {
          if (Array.isArray(refused) && refused.length) toast.warning(t("promo.couponDropped", { code: refused.map((check) => check.code).join("، "), reason: reasonOf(refused[0] as CouponCheck) }));
        })
        .catch((error: unknown) => {
          if (!isNetworkFailure(error)) setFailed(true);
        })
        .finally(() => setBusy((current) => (current === "apply" ? null : current)));
    }, 600);

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // signature covers the basket; runApply reads the latest coupons itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, signature]);

  const submitCode = async () => {
    setRefusal(null);

    if (isOfflineNow()) {
      setRefusal(t("promo.offlineCoupons"));
      return;
    }

    const problem = codeProblem(code);

    if (problem) {
      setRefusal(t(`promo.code.${problem}`));
      return;
    }

    const typed = normalizeCode(code);

    if (memo.coupons.includes(typed)) {
      setRefusal(t("promo.alreadyAdded"));
      return;
    }

    setBusy("check");

    try {
      let check: CouponCheck;

      try {
        check = readValidate(await validateCoupon({ code: typed, branch_id: order.branch_id, order_id: order.id, channel: order.order_type, reserve: true, ...(order.customer_id ? { customer_id: order.customer_id } : {}) }), typed);
      } catch (error) {
        setRefusal(refusalFrom(error, typed));
        return;
      }

      if (!check.valid) {
        setRefusal(reasonOf(check));
        return;
      }

      const refused = await runApply(addCoupon(memo.coupons, typed));
      const mine = refused.find((row) => row.code === typed);

      if (mine) {
        setRefusal(reasonOf(mine));
        return;
      }

      toast.success(t("promo.couponApplied", { code: typed }));
      setCode("");
      setEntering(false);
    } catch (error) {
      setRefusal(refusalFrom(error, typed));
    } finally {
      setBusy(null);
    }
  };

  const dropCoupon = async (coupon: string) => {
    if (isOfflineNow()) {
      toast.warning(t("promo.offlineCoupons"));
      return;
    }

    setBusy("check");

    try {
      await runApply(removeCoupon(memo.coupons, coupon));
      toast.success(t("promo.couponRemoved", { code: coupon }));
    } catch (error) {
      toast.error(refusalFrom(error, coupon));
    } finally {
      setBusy(null);
    }
  };

  if (mode === "none") return null;

  const summary = memo.last;
  const provisional = mode === "offline" || mode === "local";
  const canCoupon = mode === "live";
  const shown = summary && (summary.promotions.length > 0 || summary.hints.length > 0 || memo.coupons.length > 0 || summary.pointsMultiplier || summary.bonusPoints);

  if (mode === "readonly" && !shown) return null;

  return (
    <section aria-label={t("promo.title")} className="space-y-2 rounded-2xl border border-border bg-surface p-3 type-body-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold text-fg">
          <BadgePercent aria-hidden="true" className="size-4 text-brand-primary" />
          {t("promo.title")}
          {busy === "apply" && <Loader2 aria-label={t("promo.working")} className="size-3.5 animate-spin text-fg-muted" />}
        </span>
        {provisional && summary && <Badge variant="warning">{t("promo.provisional")}</Badge>}
      </div>

      {mode === "local" && !summary && <p className="type-caption text-fg-secondary">{t("promo.localOrder")}</p>}
      {failed && mode === "live" && <p className="type-caption text-danger">{t("promo.failed")}</p>}

      {summary && summary.promotions.length > 0 && (
        <ul className="space-y-1">
          {summary.promotions.map((row) => (
            <li key={row.key} className="flex items-start justify-between gap-2 text-success">
              <span className="flex min-w-0 items-start gap-1">
                <Sparkles aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                <span className="min-w-0">
                  <bdi>{row.name || t("promo.unnamed")}</bdi>
                  {row.freeValue && Number(row.freeValue) > 0 && (
                    <span className="flex items-center gap-1 type-caption text-fg-secondary">
                      <Gift aria-hidden="true" className="size-3" />
                      {t("promo.giftWorth", { amount: money(row.freeValue) })}
                    </span>
                  )}
                </span>
              </span>
              {Number(row.amount) > 0 && <span dir="ltr">−{money(row.amount)}</span>}
            </li>
          ))}
        </ul>
      )}

      {summary && hasSavings(summary) && Number(summary.savings) > 0 && (
        <div className="flex items-center justify-between gap-2 border-t border-border pt-1.5 font-semibold text-success">
          <span>{t("promo.savings")}</span>
          <span dir="ltr">−{money(summary.savings)}</span>
        </div>
      )}
      {summary && Number(summary.savings) > 0 && !provisional && <p className="type-caption text-fg-muted">{t("promo.savingsHint")}</p>}

      {summary?.pointsMultiplier && Number(summary.pointsMultiplier) > 1 && <p className="type-caption text-fg-secondary">{t("promo.points", { multiplier: summary.pointsMultiplier })}</p>}
      {summary?.bonusPoints && Number(summary.bonusPoints) > 0 && <p className="type-caption text-fg-secondary">{t("promo.bonusPoints", { count: Number(summary.bonusPoints) })}</p>}

      {summary?.hints.map((hint) => (
        <p key={hint} className="flex items-start gap-1 type-caption text-info">
          <Lightbulb aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {hint}
        </p>
      ))}

      {memo.coupons.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={t("promo.coupons")}>
          {memo.coupons.map((coupon) => (
            <li key={coupon} className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted py-0.5 ps-2.5 pe-0.5 type-caption text-fg">
              <Ticket aria-hidden="true" className="size-3" />
              <span dir="ltr" className="font-mono">
                {coupon}
              </span>
              {canCoupon && <IconButton size="sm" variant="ghost" icon={<X className="size-3.5" />} aria-label={t("promo.removeCoupon", { code: coupon })} disabled={busy !== null} onClick={() => void dropCoupon(coupon)} />}
            </li>
          ))}
        </ul>
      )}

      {provisional && editable && (
        <p className="flex items-start gap-1 type-caption text-warning">
          <WifiOff aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {t("promo.offlineCoupons")}
        </p>
      )}

      {canCoupon &&
        (entering ? (
          <form
            className="space-y-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              void submitCode();
            }}
          >
            <div className="flex gap-2">
              <Input
                aria-label={t("promo.codeLabel")}
                placeholder={t("promo.codePlaceholder")}
                autoFocus
                dir="ltr"
                autoComplete="off"
                maxLength={60}
                value={code}
                isInvalid={Boolean(refusal)}
                onChange={(event) => {
                  setCode(event.target.value.toUpperCase());
                  setRefusal(null);
                }}
              />
              <Button type="submit" isLoading={busy === "check"} disabled={busy !== null || !code.trim()}>
                {t("promo.apply")}
              </Button>
              <IconButton
                type="button"
                variant="ghost"
                icon={<X className="size-4" />}
                aria-label={t("common.cancel")}
                onClick={() => {
                  setEntering(false);
                  setCode("");
                  setRefusal(null);
                }}
              />
            </div>
            {refusal && (
              <p role="alert" className="type-caption text-danger">
                {refusal}
              </p>
            )}
            <p className="type-caption text-fg-muted">{t("promo.scanHint")}</p>
          </form>
        ) : (
          <Button variant="outline" size="sm" className="w-full rounded-xl" disabled={memo.coupons.length >= 10} onClick={() => setEntering(true)}>
            <Ticket aria-hidden="true" className="size-4" />
            {t("promo.addCoupon")}
          </Button>
        ))}

      {!summary && mode === "live" && !failed && busy !== "apply" && <p className="type-caption text-fg-muted">{t("promo.none")}</p>}
    </section>
  );
}
