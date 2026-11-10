import {
  useMemo,
  useState,
} from "react";

import {
  ScrollText,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  CNX,
  useConnectorLog,
  useConnectorLogs,
  useConnectors,
} from "./payments-api";

import {
  errorText,
  pageCount,
} from "./payments.logic";

import {
  DayFilter,
  Fact,
  FilterBox,
  JsonBlock,
  ToneBadge,
} from "./payments-ui";

const LIMIT = 50;

const FILTER_KEYS = ["connector", "ok", "from", "to"] as const;

function LogSheet({
  id,
  connectorName,
  onClose,
}: {
  id: string;
  connectorName: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const query = useConnectorLog(id);
  const log = query.data;
  const status = log?.status ?? log?.http_status ?? null;
  const problem = errorText(log?.error);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent title={t("logs.detailTitle")} description={connectorName} closeLabel={t("common.close")} size="md">
        <SheetBody className="space-y-4">
          {query.isPending ? (
            <Skeleton className="h-40 w-full" />
          ) : query.isError || !log ? (
            <InfoBanner tone="danger" title={t("logs.loadFailed")} action={<Button size="sm" variant="outline" onClick={() => void query.refetch()}>{t("common.retry")}</Button>} />
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Fact label={t("common.status")} value={<ToneBadge tone={log.ok ? "success" : "danger"}>{t(log.ok ? "endpoints.callOk" : "endpoints.callFailed")}</ToneBadge>} />
                <Fact label={t("common.date")} value={log.created_at ? formatDateTime(log.created_at, language) : "—"} />
                <Fact label={t("logs.http")} value={status !== null ? <bdi dir="ltr">{status}</bdi> : "—"} />
                <Fact label={t("logs.durationLabel")} value={typeof log.duration_ms === "number" ? t("logs.duration", { value: log.duration_ms.toLocaleString(language) }) : "—"} />
                {typeof log.attempts === "number" && <Fact label={t("logs.attemptsLabel")} value={log.attempts.toLocaleString(language)} />}
                {log.method || log.url ? <Fact label={t("endpoints.request")} value={<bdi dir="ltr" className="break-all font-mono type-caption">{`${log.method ?? ""} ${log.url ?? ""}`.trim()}</bdi>} /> : null}
              </dl>
              {problem && <InfoBanner tone="danger" title={t("logs.error")} description={<bdi dir="ltr">{problem}</bdi>} />}
              <InfoBanner tone="neutral" title={t("logs.maskedHint")} />
              <div className="space-y-1">
                <p className="type-caption font-semibold text-fg-secondary">{t("logs.request")}</p>
                <JsonBlock value={log.request} />
              </div>
              <div className="space-y-1">
                <p className="type-caption font-semibold text-fg-secondary">{t("logs.response")}</p>
                <JsonBlock value={log.response} />
              </div>
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/*
 * ==========================================
 * CONNECTOR CALL LOG — /payments/connector-logs (N1_PAY §7)
 * ==========================================
 *
 * Every outgoing call; secrets show as ••••.
 */
export function ConnectorLogsPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const canSeeConnectors = useCan(CNX.view);
  const connectors = useConnectors(canSeeConnectors);
  const list = useListUrlState(FILTER_KEYS);
  const filters = list.filters;
  const [opened, setOpened] = useState<string | null>(null);
  const query = useConnectorLogs({
    connector_id: filters.connector || undefined,
    ok: filters.ok || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    limit: LIMIT,
    offset: (list.page - 1) * LIMIT,
  });
  const rows = query.data?.items ?? [];
  const names = useMemo(() => new Map((connectors.data ?? []).map((row) => [row.id, row.name])), [connectors.data]);
  const nameOf = (id: string | null | undefined) => (id ? (names.get(id) ?? "—") : "—");
  const openedRow = rows.find((row) => row.id === opened);

  return (
    <>
      <ListPageTemplate
        title={t("logs.title")}
        description={t("logs.description")}
        total={query.data?.total}
        filters={
          <>
            {canSeeConnectors && (
              <FilterBox wide>
                <Select
                  aria-label={t("logs.connector")}
                  dir={i18n.dir()}
                  value={filters.connector || "all"}
                  onValueChange={(value) => list.setFilter("connector", value === "all" ? null : value)}
                  options={[{ value: "all", label: t("logs.allConnectors") }, ...(connectors.data ?? []).map((row) => ({ value: row.id, label: row.name }))]}
                />
              </FilterBox>
            )}
            <FilterBox>
              <Select
                aria-label={t("logs.result")}
                dir={i18n.dir()}
                value={filters.ok || "all"}
                onValueChange={(value) => list.setFilter("ok", value === "all" ? null : value)}
                options={[{ value: "all", label: t("logs.allResults") }, { value: "true", label: t("endpoints.callOk") }, { value: "false", label: t("endpoints.callFailed") }]}
              />
            </FilterBox>
            <DayFilter id="log-from" label={t("common.from")} value={filters.from ?? ""} onChange={(value) => list.setFilter("from", value || null)} />
            <DayFilter id="log-to" label={t("common.to")} value={filters.to ?? ""} onChange={(value) => list.setFilter("to", value || null)} />
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Object.values(filters).some(Boolean)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <ScrollText aria-hidden="true" className="size-6" />, title: t("logs.empty"), description: t("logs.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.date")}</TableHead>
                <TableHead>{t("logs.connector")}</TableHead>
                <TableHead>{t("logs.http")}</TableHead>
                <TableHead>{t("logs.durationLabel")}</TableHead>
                <TableHead>{t("logs.result")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const status = row.status ?? row.http_status ?? null;
                const problem = errorText(row.error);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <button type="button" className="text-start font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline" onClick={() => setOpened(row.id)}>
                        {row.created_at ? formatDateTime(row.created_at, language) : t("logs.open")}
                      </button>
                      {problem && <p className="line-clamp-1 type-caption text-danger"><bdi dir="ltr">{problem}</bdi></p>}
                    </TableCell>
                    <TableCell><bdi>{nameOf(row.connector_id)}</bdi></TableCell>
                    <TableCell className="tabular-nums">{status !== null ? <bdi dir="ltr">{status}</bdi> : "—"}</TableCell>
                    <TableCell className="tabular-nums">{typeof row.duration_ms === "number" ? t("logs.duration", { value: row.duration_ms.toLocaleString(language) }) : "—"}</TableCell>
                    <TableCell><ToneBadge tone={row.ok ? "success" : "danger"}>{t(row.ok ? "endpoints.callOk" : "endpoints.callFailed")}</ToneBadge></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {opened && <LogSheet id={opened} connectorName={nameOf(openedRow?.connector_id)} onClose={() => setOpened(null)} />}
    </>
  );
}
