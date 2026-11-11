import { useState } from "react";

import { CheckCircle2, Crown, Gift, WifiOff } from "lucide-react";

import { useQuery } from "@tanstack/react-query";

import { i18n, useTranslation } from "@onsetway/i18n";

import { Badge, Button, EmptyState, FormField, InfoBanner, Input, Skeleton, toast } from "@onsetway/ui";

import { formatMoney } from "../money";

import { isLocalId } from "../offline/outbox";

import { isNetworkFailure, isOfflineNow, useSync } from "../offline/sync-store";

import type { OrderControls } from "../order-types";

import { addComp, addDiscount, addLine, createIdempotencyKey } from "../pos-api";

import { usePos } from "../pos-context";

import { errorMessage } from "../pos-errors";

import type { OrderDetail } from "../pos-types";

import { isItemOnHold } from "../quality/hold-api";

import { SheetFrame } from "../SheetFrame";

import { getCustomerLoyalty, listCustomerRewards, redeemReward } from "./loyalty-api";

import { last4Ok } from "./loyalty-logic";

import { addedLineId, affordable, redeemBody, rewardApplication, type PosReward, type RewardApplication } from "./rewards-logic";

/*
 * Spent points, reward not on the order yet:
 * the free line may already be there (then only
 * making it free is left).
 */
interface Redeemed {
  reward: PosReward;
  application: RewardApplication;
  lineId: string | null;
}

/*
 * ==========================================
 * LOYALTY REWARDS AT THE COUNTER (LOY §2, §3)
 * ==========================================
 *
 * The customer's affordable rewards here; the
 * cashier picks one, the points are spent
 * (Idempotency-Key), then the POS puts it on
 * the order: a free item (added, then made
 * free) or a discount. Never offline.
 */
export function RewardsSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const sync = useSync();
  const offline = isOfflineNow() || isLocalId(order.id);
  const language = i18n.language;
  const money = (value: string | null) => formatMoney(value, order.currency_code, language);
  const customerId = order.customer_id;
  const [picked, setPicked] = useState<PosReward | null>(null);
  const [pin, setPin] = useState("");
  const [last4, setLast4] = useState("");
  const [key, setKey] = useState(createIdempotencyKey);
  const [redeemed, setRedeemed] = useState<Redeemed | null>(null);
  const [checking, setChecking] = useState(false);
  const live = Boolean(customerId) && sync.online && !offline;
  const brief = useQuery({ queryKey: ["pos", "loyalty", customerId], queryFn: () => getCustomerLoyalty(customerId!), enabled: live, staleTime: 30_000, retry: false });
  const rewards = useQuery({ queryKey: ["pos", "loyalty-rewards", customerId, pos.branchId], queryFn: () => listCustomerRewards(customerId!, pos.branchId), enabled: live, staleTime: 30_000, retry: false });
  const balance = brief.data?.available ?? brief.data?.balance ?? null;
  const list = affordable(rewards.data ?? [], balance);
  const itemName = (reward: PosReward) => reward.menu_item_name ?? (reward.menu_item_id ? ctl.items.get(reward.menu_item_id)?.name : null) ?? reward.name;

  const kindLabel = (reward: PosReward) =>
    reward.reward_type === "menu_item"
      ? t("rewards.kinds.menu_item", { name: itemName(reward) })
      : reward.reward_type === "discount_percent"
        ? t("rewards.kinds.discount_percent", { value: Number(reward.discount_value ?? 0).toLocaleString(language) })
        : t("rewards.kinds.discount_amount", { amount: money(reward.discount_value) });

  const reasonFor = (reward: PosReward) => t("rewards.reason", { name: reward.name });

  const finish = (reward: PosReward) => {
    toast.success(t("rewards.applied", { name: reward.name }));
    onClose();
  };

  /*
   * Puts the spent reward on the order. Each
   * step is its own call (a manager approval
   * repeats only that step).
   */
  const applyReward = async (state: Redeemed) => {
    const { application, reward } = state;

    if (!application) return;

    if (application.kind === "discount") {
      const done = await ctl.run("reward-apply", (approval) => addDiscount(order.id, { kind: application.discountKind, value: Number(application.value), reason: reasonFor(reward) }, approval));

      if (done) finish(reward);

      return;
    }

    let lineId = state.lineId;

    if (!lineId) {
      const before = (ctl.order ?? order).lines;
      const after = await ctl.run("reward-apply", () => addLine(order.id, { item_id: application.itemId, quantity: 1 }));

      if (!after) return;

      lineId = addedLineId(before, after.lines, application.itemId);
      setRedeemed({ ...state, lineId });

      if (!lineId) return;
    }

    const freed = await ctl.run("reward-apply", (approval) => addComp(order.id, { line_id: lineId, reason_code: "promotion", reason: reasonFor(reward) }, approval));

    if (freed) finish(reward);
  };

  const redeem = async () => {
    if (!picked || !customerId) return;

    /*
     * K4 QLT §5: don't spend points on a free
     * item that can't be sold right now.
     */
    if (picked.reward_type === "menu_item" && picked.menu_item_id) {
      setChecking(true);
      const held = await isItemOnHold(picked.menu_item_id, pos.branchId);
      setChecking(false);

      if (held) {
        toast.error(t("quality.onHold", { name: itemName(picked) }));
        return;
      }
    }

    const reward = picked;
    const answer = await ctl.run("reward-redeem", () => redeemReward(reward.id, redeemBody({ customerId, branchId: pos.branchId, orderId: order.id, pin, phoneLast4: last4 }), key), {
      onError: (error) => {
        // same key on a retry after a lost answer; a real answer = new operation
        if (!isNetworkFailure(error)) setKey(createIdempotencyKey());

        return false;
      },
    });

    if (answer === null) return;

    setKey(createIdempotencyKey());
    void brief.refetch();
    void rewards.refetch();

    const state: Redeemed = { reward, application: rewardApplication(answer, reward), lineId: null };

    setRedeemed(state);
    await applyReward(state);
  };

  const busy = ctl.busy === "reward-redeem" || ctl.busy === "reward-apply" || checking;

  const body = () => {
    if (offline) return <InfoBanner tone="warning" icon={<WifiOff aria-hidden="true" className="size-4" />} title={t("loyalty.offline")} />;

    if (redeemed) {
      return (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border-2 border-success/40 bg-success/5 p-4">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success" />
            <span className="min-w-0">
              <span className="block type-body-sm font-semibold text-fg">{t("rewards.redeemed", { name: redeemed.reward.name })}</span>
              <span className="block type-caption text-fg-secondary">{kindLabel(redeemed.reward)}</span>
            </span>
          </div>
          {redeemed.application ? (
            <InfoBanner tone="warning" title={t("rewards.notOnOrder")} description={t("rewards.notOnOrderHint")} />
          ) : (
            <InfoBanner tone="warning" title={t("rewards.manualApply")} />
          )}
          {redeemed.application && (
            <Button size="touch" className="w-full rounded-xl text-lg" isLoading={busy} onClick={() => void applyReward(redeemed)}>
              {t("rewards.applyAgain")}
            </Button>
          )}
        </div>
      );
    }

    if (brief.isLoading || rewards.isLoading) {
      return (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      );
    }

    if (brief.data && !brief.data.enrolled) return <InfoBanner tone="info" title={t("rewards.notMember")} />;

    if (rewards.isError) {
      return (
        <InfoBanner
          tone="danger"
          title={errorMessage(rewards.error)}
          action={
            <Button size="sm" variant="outline" onClick={() => void rewards.refetch()}>
              {t("loyalty.retry")}
            </Button>
          }
        />
      );
    }

    if (!list.length) return <EmptyState icon={<Gift aria-hidden="true" className="size-8" />} title={t("rewards.none")} description={t("rewards.noneHint")} />;

    return (
      <div className="space-y-4">
        {balance !== null && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-muted p-4">
            <span className="type-body-sm text-fg-secondary">{t("loyalty.balance")}</span>
            <span className="text-lg font-bold tabular-nums text-fg">{t("loyalty.pointsShort", { value: balance.toLocaleString(language) })}</span>
          </div>
        )}

        <div role="radiogroup" aria-label={t("rewards.title")} className="grid gap-2 sm:grid-cols-2">
          {list.map((reward) => {
            const active = picked?.id === reward.id;

            return (
              <button
                key={reward.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPicked(active ? null : reward)}
                className={`flex min-h-20 flex-col items-start gap-1 rounded-2xl border-2 p-4 text-start transition-colors ${active ? "border-brand-primary bg-brand-soft" : "border-border bg-surface hover:border-brand-primary/50"}`}
              >
                <span className="flex w-full items-start justify-between gap-2">
                  <span className="min-w-0 type-body-sm font-semibold text-fg">{reward.name}</span>
                  <Badge variant={active ? "primary" : "neutral"}>{t("loyalty.pointsShort", { value: reward.points_cost.toLocaleString(language) })}</Badge>
                </span>
                <span className="type-caption text-fg-secondary">{kindLabel(reward)}</span>
                {reward.description && <span className="line-clamp-2 type-caption text-fg-tertiary">{reward.description}</span>}
              </button>
            );
          })}
        </div>

        {picked && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="reward-pin" label={t("loyalty.pin")} description={t("loyalty.identityHint")}>
              <Input type="password" inputMode="numeric" dir="ltr" autoComplete="off" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value)} />
            </FormField>
            <FormField id="reward-last4" label={t("loyalty.phoneLast4")} error={last4Ok(last4) ? undefined : t("loyalty.errors.last4")}>
              <Input inputMode="numeric" dir="ltr" maxLength={4} value={last4} onChange={(event) => setLast4(event.target.value.replace(/\D/g, ""))} />
            </FormField>
          </div>
        )}
      </div>
    );
  };

  return (
    <SheetFrame
      title={t("rewards.title")}
      description={t("rewards.hint")}
      onClose={onClose}
      footer={
        !offline && !redeemed && picked ? (
          <Button size="touch" className="w-full rounded-xl text-lg" disabled={!last4Ok(last4)} isLoading={busy} onClick={() => void redeem()}>
            <Crown aria-hidden="true" className="size-5" />
            {t("rewards.redeem", { points: picked.points_cost.toLocaleString(language) })}
          </Button>
        ) : undefined
      }
    >
      {body()}
    </SheetFrame>
  );
}
