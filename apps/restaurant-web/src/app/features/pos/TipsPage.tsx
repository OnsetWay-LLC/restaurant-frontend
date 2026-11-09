import {
  useState,
} from "react";

import {
  formatMinutes,
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  Coins,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  EmptyState,
  InfoBanner,
  PageHeader,
  SegmentedControl,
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
  usePageBranch,
} from "../dining/dining-common";

import {
  useTips,
  useTipsPool,
} from "./pos-common";

import {
  poolOf,
} from "./pos-logic";

import {
  BranchSelect,
  DayInput,
} from "./pos-ui";

/*
 * ==========================================
 * TIPS — /pos/tips (POS §8 + addendum §7)
 * ==========================================
 *
 * Each waiter's tips by payment method, and the
 * shared pool split by hours worked (from
 * attendance) when the branch shares tips.
 */
export function TipsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const [branchId, setBranchId] = usePageBranch();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [view, setView] = useState<"staff" | "pool">("staff");
  const params = { branch_id: branchId, date_from: from || undefined, date_to: to || undefined };
  const tips = useTips(params);
  const poolQuery = useTipsPool(params, view === "pool");
  const pool = poolOf(poolQuery.data);
  const rows = tips.data?.items ?? [];

  return (
    <section className="space-y-5">
      <PageHeader title={t("tips.title")} description={t("tips.description")} />
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <BranchSelect value={branchId} onChange={setBranchId} />
        <DayInput id="tips-from" label={t("common.from")} value={from} onChange={setFrom} />
        <DayInput id="tips-to" label={t("common.to")} value={to} onChange={setTo} />
      </div>
      <SegmentedControl aria-label={t("tips.view")} value={view} onValueChange={(value) => setView(value as "staff" | "pool")} options={[{ value: "staff", label: t("tips.byStaff") }, { value: "pool", label: t("tips.pool") }]} />

      {view === "staff" ? (
        tips.isPending ? (
          <Skeleton className="h-56 w-full" />
        ) : tips.isError ? (
          <QueryErrorState error={tips.error} onRetry={() => void tips.refetch()} />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <StatTile icon={<Coins aria-hidden="true" className="size-5" />} label={t("tips.total")} value={format(tips.data?.grand_total ?? "0")} tone="success" />
              {tips.data?.tip_mode && <StatTile icon={<Coins aria-hidden="true" className="size-5" />} label={t("settings.tipMode")} value={t(`settings.tipModes.${tips.data.tip_mode}`)} />}
            </div>
            {rows.length === 0 ? (
              <div className="rounded-card border border-border bg-surface py-8"><EmptyState icon={<Coins aria-hidden="true" className="size-6" />} title={t("tips.empty")} /></div>
            ) : (
              <div className="overflow-x-auto rounded-card border border-border bg-surface">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("common.staff")}</TableHead>
                      <TableHead>{t("tips.byMethod")}</TableHead>
                      <TableHead>{t("tips.total")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.user_id}>
                        <TableCell><bdi className="font-semibold text-fg">{row.full_name}</bdi></TableCell>
                        <TableCell>
                          <span className="flex flex-wrap gap-1">
                            {row.by_method.map((method) => (
                              <Badge key={method.method} variant="neutral">{t("tips.methodLine", { method: t(`methods.${method.method}`), amount: format(method.tips), payments: method.payments })}</Badge>
                            ))}
                          </span>
                        </TableCell>
                        <TableCell className="tabular-nums font-semibold">{format(row.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </>
        )
      ) : poolQuery.isPending ? (
        <Skeleton className="h-56 w-full" />
      ) : poolQuery.isError ? (
        <QueryErrorState error={poolQuery.error} onRetry={() => void poolQuery.refetch()} />
      ) : (
        <>
          {tips.data?.tip_mode && tips.data.tip_mode !== "shared_by_hours" && <InfoBanner tone="info" title={t("tips.poolOff")} description={t("tips.poolOffHint")} />}
          <InfoBanner tone="neutral" title={t("tips.poolHow")} description={t("tips.poolHowHint")} />
          <StatTile icon={<Coins aria-hidden="true" className="size-5" />} label={t("tips.poolTotal")} value={format(pool.total)} tone="success" />
          {pool.rows.length === 0 ? (
            <p className="type-body-sm text-fg-secondary">{t("tips.empty")}</p>
          ) : (
            <div className="overflow-x-auto rounded-card border border-border bg-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("common.staff")}</TableHead>
                    <TableHead>{t("tips.hours")}</TableHead>
                    <TableHead>{t("tips.share")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pool.rows.map((row, index) => (
                    <TableRow key={row.userId || index}>
                      <TableCell><bdi className="font-semibold text-fg">{row.name}</bdi></TableCell>
                      <TableCell>{row.minutes === null ? "—" : formatMinutes(row.minutes, language)}</TableCell>
                      <TableCell className="tabular-nums font-semibold">{format(row.share)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
