import {
  useState,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  ListX,
  Trash2,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  EmptyState,
  PageHeader,
  Skeleton,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useWasteLog,
} from "./pos-common";

import {
  wasteOf,
} from "./pos-logic";

import {
  BranchSelect,
  DayInput,
} from "./pos-ui";

/*
 * ==========================================
 * WASTE LOG — /pos/waste (W2 §4)
 * ==========================================
 *
 * Items cancelled after the kitchen made them:
 * what was thrown away, why, and what it cost.
 * Items cancelled before they were made go back
 * to stock and aren't listed.
 */
export function WasteLogPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const [branchId, setBranchId] = usePageBranch();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = useWasteLog({ branch_id: branchId, from: from || undefined, to: to || undefined });
  const waste = wasteOf(query.data);
  const reason = (code: string) => t(`waste.reasons.${code}`, { defaultValue: t("waste.reasons.other") });
  const lines = waste.byReason.reduce((sum, row) => sum + row.count, 0) || waste.items.length;

  return (
    <section className="space-y-5">
      <PageHeader title={t("waste.title")} description={t("waste.description")} />
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <BranchSelect value={branchId} onChange={setBranchId} />
        <DayInput id="waste-from" label={t("common.from")} value={from} onChange={setFrom} />
        <DayInput id="waste-to" label={t("common.to")} value={to} onChange={setTo} />
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <StatTile icon={<Trash2 aria-hidden="true" className="size-5" />} label={t("waste.totalCost")} value={format(waste.totalCost)} tone={Number(waste.totalCost) > 0 ? "danger" : "neutral"} />
            <StatTile icon={<ListX aria-hidden="true" className="size-5" />} label={t("waste.lines")} value={lines.toLocaleString(language)} />
          </div>

          {waste.byReason.length > 0 && (
            <Card title={t("waste.byReason")}>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("common.reason")}</TableHead>
                      <TableHead>{t("waste.count")}</TableHead>
                      <TableHead>{t("waste.cost")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {waste.byReason.map((row) => (
                      <TableRow key={row.reason}>
                        <TableCell>{reason(row.reason)}</TableCell>
                        <TableCell className="tabular-nums">{row.count.toLocaleString(language)}</TableCell>
                        <TableCell className="tabular-nums font-semibold">{format(row.cost)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}

          {waste.items.length === 0 ? (
            <div className="rounded-card border border-border bg-surface py-8">
              <EmptyState icon={<Trash2 aria-hidden="true" className="size-6" />} title={t("waste.empty")} description={t("waste.emptyHint")} />
            </div>
          ) : (
            <Card title={t("waste.items")}>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("waste.item")}</TableHead>
                      <TableHead>{t("waste.quantity")}</TableHead>
                      <TableHead>{t("common.reason")}</TableHead>
                      <TableHead>{t("waste.when")}</TableHead>
                      <TableHead>{t("waste.cost")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {waste.items.map((row) => (
                      <TableRow key={row.key}>
                        <TableCell>
                          <bdi className="font-semibold text-fg">{row.name}</bdi>
                          {row.orderNo && <p className="type-caption text-fg-secondary">{t("waste.order", { no: row.orderNo })}</p>}
                        </TableCell>
                        <TableCell className="tabular-nums">{Number(row.quantity).toLocaleString(language)}</TableCell>
                        <TableCell><Badge variant="neutral">{reason(row.reason)}</Badge></TableCell>
                        <TableCell>
                          {row.when ? formatDateTime(row.when, language) : "—"}
                          {row.by && <p className="type-caption text-fg-secondary"><bdi>{row.by}</bdi></p>}
                        </TableCell>
                        <TableCell className="tabular-nums font-semibold">{format(row.cost)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}
        </>
      )}
    </section>
  );
}
