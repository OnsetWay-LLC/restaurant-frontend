import type { ReactNode } from "react";

import { BadgePercent } from "lucide-react";

import { useQuery } from "@tanstack/react-query";

import { i18n, useTranslation } from "@onsetway/i18n";

import { InfoBanner } from "@onsetway/ui";

import { formatMoney } from "../money";

import { isLocalId } from "../offline/outbox";

import { useSync } from "../offline/sync-store";

import type { OrderDetail } from "../pos-types";

import { capacityVerdict, discountBase, readCapacity, requestedMilli, type CapacityVerdict } from "./capacity-logic";

import { getDiscountCapacity } from "./promo-api";

/*
 * ==========================================
 * DISCOUNT ROOM (PRM §3 discount-capacity)
 * ==========================================
 *
 * Before a manual discount: how much room is
 * left under the order's discount cap, and a
 * warning when the one typed won't fit or a
 * promotion blocks it. Quiet when the check
 * can't be made (offline, an order not synced,
 * no answer) — the server still decides.
 */
export function useDiscountCapacity(order: OrderDetail, lineId: string | undefined, kind: "percent" | "amount", value: bigint | null): { verdict: CapacityVerdict; notice: ReactNode } {
  const { t } = useTranslation("pos/pos");
  const sync = useSync();
  const query = useQuery({
    queryKey: ["pos", "discount-capacity", order.id, order.totals?.grand_total ?? null, order.discounts.length],
    queryFn: async () => readCapacity(await getDiscountCapacity(order.id)),
    enabled: sync.online && !isLocalId(order.id),
    staleTime: 15_000,
    retry: false,
  });
  const capacity = query.data ?? null;
  const requested = requestedMilli(kind, value, discountBase(order, lineId));
  const verdict = capacityVerdict(capacity, requested);
  const money = (amount: string | null) => formatMoney(amount, order.currency_code, i18n.language);

  if (!capacity) {
    return { verdict, notice: query.isLoading && query.fetchStatus !== "idle" ? <p className="type-caption text-fg-secondary">{t("discountRoom.checking")}</p> : null };
  }

  const room =
    capacity.remaining !== null ? (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-muted p-4">
        <span className="inline-flex items-center gap-2 type-body-sm text-fg-secondary">
          <BadgePercent aria-hidden="true" className="size-4 text-brand-primary" />
          {t("discountRoom.left")}
        </span>
        <span className="text-end">
          <span className="block text-lg font-bold tabular-nums text-fg" dir="ltr">
            {money(capacity.remaining)}
          </span>
          {capacity.cap !== null && (
            <span className="block type-caption text-fg-secondary">{capacity.used !== null ? t("discountRoom.ofCapUsed", { cap: money(capacity.cap), used: money(capacity.used) }) : t("discountRoom.ofCap", { cap: money(capacity.cap) })}</span>
          )}
        </span>
      </div>
    ) : (
      <p className="type-caption text-fg-secondary">{t("discountRoom.noCap")}</p>
    );

  const warning =
    verdict === "blocked" ? (
      <InfoBanner tone="danger" title={t("discountRoom.blocked")} description={t("discountRoom.blockedHint")} />
    ) : verdict === "over" ? (
      <InfoBanner tone="warning" title={t("discountRoom.over", { amount: money(capacity.remaining) })} description={t("discountRoom.overHint")} />
    ) : verdict === "approval" ? (
      <InfoBanner tone="info" title={t("discountRoom.approval")} />
    ) : null;

  return {
    verdict,
    notice: (
      <div className="space-y-3">
        {room}
        {warning}
      </div>
    ),
  };
}
