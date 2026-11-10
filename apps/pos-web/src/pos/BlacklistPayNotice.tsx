import {
  useQuery,
} from "@tanstack/react-query";

import {
  ShieldAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  InfoBanner,
} from "@onsetway/ui";

import {
  getCustomer,
} from "./pos-api";

import {
  isBlacklistBlocked,
} from "./table-hold";

/*
 * X1 §3: a blocked customer can't pay on
 * account, by credit, cheque, wallet or
 * points (unless the branch only warns, or a
 * manager has pos.blacklist.override). Said
 * before the cashier tries; the server still
 * decides.
 */
export function BlacklistPayNotice({ customerId, method }: { customerId: string | null; method: string }) {
  const { t } = useTranslation("pos/pos");
  const customer = useQuery({
    queryKey: ["pos", "customers", "one", customerId],
    queryFn: () => getCustomer(customerId!),
    enabled: Boolean(customerId),
    staleTime: 5 * 60_000,
  });

  if (!customer.data?.isBlacklisted || !isBlacklistBlocked(method)) return null;

  return <InfoBanner tone="danger" icon={<ShieldAlert aria-hidden="true" className="size-4" />} title={t("blacklist.payTitle")} description={customer.data.blacklistReason ?? t("blacklist.payHint")} />;
}
