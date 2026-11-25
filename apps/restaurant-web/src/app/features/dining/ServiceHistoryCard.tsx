import {
  useState,
} from "react";

import {
  BellRing,
  Siren,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  Pagination,
  Skeleton,
} from "@onsetway/ui";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  HISTORY_PAGE,
  callStatusTone,
  callSummary,
  historyRangeProblem,
  splitSeconds,
  useServiceHistory,
} from "./service-common";
import {
  isNamedTable,
} from "./table-label";

const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/*
 * ==========================================
 * SERVICE CALLS HISTORY (C1 §8, pos.qr.report)
 * ==========================================
 *
 * GET /pos/service-calls/history: every table
 * call in a period — the table, what was asked
 * for, who answered and how fast. Ids and item
 * codes are never shown.
 */
export function ServiceHistoryCard({
  branchId,
}: {
  branchId: string;
}) {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const [range, setRange] = useState(() => {
    const today = new Date();

    return { from: isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)), to: isoDay(today) };
  });
  const [page, setPage] = useState(1);
  const problem = historyRangeProblem(range.from, range.to);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Amman";
  const query = useServiceHistory({ branch_id: branchId, from: range.from, to: range.to, tz, page, limit: HISTORY_PAGE }, !problem);
  const rows = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / HISTORY_PAGE));
  const duration = (value: number | null) => {
    const parts = splitSeconds(value);

    return parts ? t("service.duration", { minutes: parts.minutes, seconds: parts.seconds }) : "—";
  };
  const set = (patch: Partial<typeof range>) => {
    setRange((before) => ({ ...before, ...patch }));
    setPage(1);
  };

  return (
    <Card title={t("service.history.title")} description={t("service.history.hint")}>
      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
        <FormField id="svc-history-from" label={t("service.history.from")}>
          <Input id="svc-history-from" type="date" dir="ltr" value={range.from} onChange={(event) => set({ from: event.target.value })} />
        </FormField>
        <FormField id="svc-history-to" label={t("service.history.to")}>
          <Input id="svc-history-to" type="date" dir="ltr" value={range.to} onChange={(event) => set({ to: event.target.value })} />
        </FormField>
      </div>

      {problem ? (
        <InfoBanner tone="warning" title={t(`service.history.${problem === "order" ? "rangeOrder" : "rangeRequired"}`)} />
      ) : query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<BellRing aria-hidden="true" className="size-6" />} title={t("service.history.empty")} />
      ) : (
        <>
          <ul className="divide-y divide-border rounded-card border border-border">
            {rows.map((row, index) => {
              const asked = callSummary(row.lines, language);

              return (
                <li key={row.id || index} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 p-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="flex flex-wrap items-center gap-2 type-body-sm font-semibold text-fg">
                      <span>{row.table_code ? (isNamedTable(row.table_code) ? row.table_code.trim() : t("service.history.table", { table: row.table_code })) : t("service.history.noTable")}</span>
                      {row.section_name && <span className="font-normal text-fg-secondary"><bdi>{row.section_name}</bdi></span>}
                      {row.is_red && (
                        <Badge variant="danger">
                          <Siren aria-hidden="true" className="size-3" />
                          {t("service.history.escalated")}
                        </Badge>
                      )}
                    </p>
                    <p className="type-body-sm text-fg"><bdi>{asked || t("service.history.callWaiter")}</bdi></p>
                    {row.note && <p className="type-caption text-fg-secondary"><bdi>{row.note}</bdi></p>}
                    <p className="type-caption text-fg-secondary">{row.created_at ? formatDateTime(row.created_at, language) : "—"}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-end">
                    <Badge variant={callStatusTone(row.status)}>{t(`service.history.statuses.${(["pending", "acknowledged", "resolved", "cancelled"] as const).find((value) => value === row.status) ?? "other"}`)}</Badge>
                    {row.answered_by && <span className="type-caption text-fg-secondary">{t("service.history.answeredBy", { name: row.answered_by })}</span>}
                    {row.response_seconds !== null && <span className="type-caption tabular-nums text-fg-secondary">{t("service.history.responded", { time: duration(row.response_seconds) })}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination
            page={page}
            pageCount={pageCount}
            onPageChange={setPage}
            previousLabel={t("service.history.previous")}
            nextLabel={t("service.history.next")}
            statusLabel={t("service.history.pageOf", { page, total: pageCount })}
            getPageLabel={(value) => t("service.history.page", { page: value })}
            ariaLabel={t("service.history.title")}
          />
        </>
      )}
    </Card>
  );
}
