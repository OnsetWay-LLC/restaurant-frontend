import { Crown } from "lucide-react";

import { useQuery } from "@tanstack/react-query";

import { i18n, useTranslation } from "@onsetway/i18n";

import { useSync } from "../offline/sync-store";

import { getCustomerLoyalty } from "./loyalty-api";

/*
 * The customer's tier and points beside their
 * name (LOY §0: the balance shows only to roles
 * allowed to see it). Silent when the customer
 * isn't a member or the role can't see it.
 */
export function LoyaltyChip({ customerId }: { customerId: string | null }) {
  const { t } = useTranslation("pos/pos");
  const sync = useSync();
  const query = useQuery({
    queryKey: ["pos", "loyalty", customerId],
    queryFn: () => getCustomerLoyalty(customerId!),
    enabled: Boolean(customerId) && sync.online,
    staleTime: 30_000,
    retry: false,
  });
  const brief = query.data;

  if (!customerId || !brief?.enrolled) return null;

  const points = brief.available ?? brief.balance;

  return (
    <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand-primary/30 bg-brand-soft px-3 type-caption font-medium text-brand-primary">
      <Crown aria-hidden="true" className="size-3.5" />
      {brief.tier?.name ?? t("loyalty.member")}
      {points !== null && <span className="tabular-nums">· {t("loyalty.pointsShort", { value: points.toLocaleString(i18n.language) })}</span>}
    </span>
  );
}
