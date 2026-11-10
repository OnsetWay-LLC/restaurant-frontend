import {
  useCan,
} from "@onsetway/access-control";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  useMoney,
} from "../../lib/money";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  RET,
  useDrawerReturns,
} from "./returns-common";

/*
 * N4 RET §1.5: cash returns paid from this
 * drawer (they already lower the expected
 * cash — no manual cash-out).
 */
export function DrawerReturnsCard({ cashSessionId }: { cashSessionId: string }) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const allowed = useCan(RET.reportView);
  const query = useDrawerReturns(cashSessionId, allowed);
  const refunds = query.data?.refunds ?? [];

  if (!allowed || !query.data || refunds.length === 0) return null;

  return (
    <Card title={t("returns.drawer.title")} description={t("returns.drawer.hint", { amount: format(query.data.cash_refunds_total ?? "0") })}>
      <ul className="divide-y divide-border">
        {refunds.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-2 py-2 type-body-sm">
            <Link to={`/pos/refunds/${row.id}`} className="underline-offset-4 hover:underline">
              <bdi dir="ltr">{row.refund_no}</bdi>
            </Link>
            <span className="text-fg-secondary">{row.created_at ? formatDateTime(row.created_at, language) : ""}</span>
            <span className="tabular-nums font-semibold">{format(row.amount)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
