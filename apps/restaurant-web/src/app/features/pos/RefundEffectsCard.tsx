import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  InfoBanner,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  Fact,
} from "./pos-ui";

import {
  RET,
  canRetryEffects,
  useRefundEffects,
  useRetryEffects,
} from "./returns-common";

const STOCK_TONE = {
  done: "success",
  processing: "info",
  partial: "warning",
  none: "neutral",
  failed: "danger",
} as const;

/*
 * N4 RET §1.3–1.4: what the return did — the
 * stock (back, wasted, or not yet) and the cash
 * out of the drawer. A failed stock return is
 * retried by the system (~30 s, 5 times); a
 * manager can retry now.
 */
export function RefundEffectsCard({ refundId }: { refundId: string }) {
  const { t } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const canRetry = useCan(RET.effectRetry);
  const showError = usePosErrorToast();
  const query = useRefundEffects(refundId);
  const retry = useRetryEffects();
  const effects = query.data;

  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!effects) return null;

  return (
    <Card
      title={t("returns.effects.title")}
      aside={
        canRetry && canRetryEffects(effects) ? (
          <Button
            size="sm"
            variant="outline"
            disabled={retry.isPending}
            onClick={() =>
              void retry
                .mutateAsync(refundId)
                .then(() => toast.success(t("returns.effects.retried")))
                .catch(showError)
            }
          >
            {retry.isPending ? t("returns.effects.retrying") : t("returns.effects.retry")}
          </Button>
        ) : undefined
      }
    >
      <dl className="grid gap-4 sm:grid-cols-3">
        <Fact label={t("returns.effects.stock")} value={<Badge variant={STOCK_TONE[effects.stockStatus]}>{t(`returns.stockStatus.${effects.stockStatus}`)}</Badge>} />
        <Fact label={t("returns.effects.restocked")} value={format(effects.restockedCost)} />
        <Fact label={t("returns.effects.waste")} value={format(effects.wasteCost)} />
        <Fact label={t("returns.effects.cashOut")} value={format(effects.drawerCashOut)} />
        {effects.drawerExpectedAfter !== null && <Fact label={t("returns.effects.drawerAfter")} value={format(effects.drawerExpectedAfter)} />}
      </dl>
      {effects.drawerShortfall && <InfoBanner tone="warning" title={t("returns.effects.shortfall")} />}
      {effects.stockStatus === "failed" && <InfoBanner tone="danger" title={t("returns.effects.failed")} description={effects.stockError ?? undefined} />}
      {effects.lines.length > 0 && (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("invoices.item")}</TableHead>
                <TableHead>{t("invoices.qty")}</TableHead>
                <TableHead>{t("returns.effects.disposition")}</TableHead>
                <TableHead>{t("returns.effects.cost")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {effects.lines.map((line, index) => (
                <TableRow key={`${line.lineId}-${index}`}>
                  <TableCell>
                    <bdi>{line.name || "—"}</bdi>
                    {line.note && <p className="type-caption text-fg-secondary"><bdi>{line.note}</bdi></p>}
                  </TableCell>
                  <TableCell className="tabular-nums">{Number(line.quantity)}</TableCell>
                  <TableCell>
                    <Badge variant={line.disposition === "waste" ? "warning" : line.disposition === "restock" ? "success" : "neutral"}>{t(`returns.dispositions.${line.disposition}`)}</Badge>
                    <p className="type-caption text-fg-secondary">{t(`returns.sources.${line.source}`, { defaultValue: "" })}</p>
                  </TableCell>
                  <TableCell className="tabular-nums">{format(line.stockCost)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}
