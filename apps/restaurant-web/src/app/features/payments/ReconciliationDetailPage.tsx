import {
  useState,
} from "react";

import {
  CheckCheck,
  Lock,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDay,
} from "@onsetway/app-kit";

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
  IconButton,
  InfoBanner,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  Pager,
} from "../../templates/Pager";

import {
  PAY,
  useAcknowledgeLine,
  useCloseReconciliation,
  useConfigNames,
  useReconciliation,
} from "./payments-api";

import {
  INTENT_TONE,
  MATCH_STATUSES,
  MATCH_TONE,
  cardLabel,
  formatAmount,
  isOpenDifference,
  isReconClosed,
  reconCounts,
  reconPeriod,
} from "./payments.logic";

import type {
  ReconLine,
} from "./payments-types";

import {
  Card,
  FilterBox,
  TableLink,
  TextSheet,
  ToneBadge,
} from "./payments-ui";

const LIMIT = 100;

/*
 * ==========================================
 * RECONCILIATION — /payments/reconciliations/:id (N1_PAY §5)
 * ==========================================
 *
 * Statement lines by match result, payments
 * the provider doesn't show, acknowledge a
 * difference, close when none is left open.
 */
export function ReconciliationDetailPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const configs = useConfigNames();
  const canManage = useCan(PAY.reconcileManage);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const query = useReconciliation(id, { match_status: status || undefined, limit: LIMIT, offset: (page - 1) * LIMIT });
  const acknowledge = useAcknowledgeLine();
  const close = useCloseReconciliation();
  const [acking, setAcking] = useState<ReconLine | null>(null);
  const [closing, setClosing] = useState(false);
  const recon = query.data;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const period = recon ? reconPeriod(recon) : null;
  const counts = recon ? reconCounts(recon) : null;
  const openCount = counts ? counts.amount_mismatch + counts.missing_local : 0;
  const closed = recon ? isReconClosed(recon) : false;
  const lines = recon?.lines ?? [];
  const missing = recon?.missing_at_provider ?? [];
  const lineTotal = typeof recon?.lines_total === "number" ? recon.lines_total : null;
  const pages = lineTotal !== null ? Math.max(1, Math.ceil(lineTotal / LIMIT)) : page + (lines.length === LIMIT ? 1 : 0);

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/payments/reconciliations", label: t("recons.back") }}
        tabsLabel={t("recons.title")}
        header={{
          title: period ? t("common.range", { from: formatDay(period.from, language), to: formatDay(period.to, language) }) : "",
          subtitle: recon ? <bdi>{configs.nameOf(recon.config_id)}</bdi> : undefined,
          status: recon ? <ToneBadge tone={closed ? "success" : openCount ? "warning" : "info"}>{t(closed ? "recons.closed" : "recons.open")}</ToneBadge> : undefined,
          actions:
            recon && canManage && !closed ? (
              <Button disabled={openCount > 0} onClick={() => setClosing(true)}>
                <Lock aria-hidden="true" className="size-4" />
                {t("recons.close")}
              </Button>
            ) : undefined,
        }}
        notices={
          recon ? (
            <>
              {!closed && openCount > 0 && <InfoBanner tone="warning" title={t("recons.openDifferences", { count: openCount })} description={t("recons.openDifferencesHint")} />}
              {closed && <InfoBanner tone="success" title={t("recons.closedTitle")} description={recon.closed_at ? formatDateTime(recon.closed_at, language) : undefined} />}
              {recon.note && <InfoBanner tone="neutral" title={t("common.note")} description={<bdi>{recon.note}</bdi>} />}
            </>
          ) : undefined
        }
        tabs={[
          {
            value: "lines",
            label: t("recons.lines"),
            content: recon && counts && (
              <div className="space-y-4">
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {[...MATCH_STATUSES, "missing_at_provider" as const].map((key) => (
                    <div key={key} className="rounded-card border border-border bg-surface p-3">
                      <dt className="type-caption text-fg-secondary">{t(`recons.matchStatuses.${key}`)}</dt>
                      <dd className={`type-body font-semibold tabular-nums ${(key === "amount_mismatch" || key === "missing_local" || key === "missing_at_provider") && counts[key] ? "text-danger" : "text-fg"}`}>{counts[key].toLocaleString(language)}</dd>
                    </div>
                  ))}
                </dl>
                <Card
                  title={t("recons.lines")}
                  aside={
                    <FilterBox>
                      <Select
                        aria-label={t("recons.matchStatus")}
                        dir={i18n.dir()}
                        value={status || "all"}
                        onValueChange={(value) => {
                          setStatus(value === "all" ? "" : value);
                          setPage(1);
                        }}
                        options={[{ value: "all", label: t("recons.allLines") }, ...MATCH_STATUSES.map((value) => ({ value, label: t(`recons.matchStatuses.${value}`) }))]}
                      />
                    </FilterBox>
                  }
                >
                  {lines.length === 0 ? (
                    <p className="type-body-sm text-fg-secondary">{t("recons.noLines")}</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("common.date")}</TableHead>
                            <TableHead>{t("recons.kind")}</TableHead>
                            <TableHead>{t("recons.gross")}</TableHead>
                            <TableHead>{t("recons.fee")}</TableHead>
                            <TableHead>{t("recons.net")}</TableHead>
                            <TableHead>{t("recons.reference")}</TableHead>
                            <TableHead>{t("common.status")}</TableHead>
                            {canManage && !closed && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {lines.map((line) => (
                            <TableRow key={line.id}>
                              <TableCell>{line.occurred_at ? formatDateTime(line.occurred_at, language) : "—"}</TableCell>
                              <TableCell>{line.kind ? t(`recons.kinds.${line.kind}`, { defaultValue: t("recons.kinds.other") }) : "—"}</TableCell>
                              <TableCell className="tabular-nums">
                                <bdi>{formatAmount(line.gross, line.currency, language)}</bdi>
                                {line.match_status === "amount_mismatch" && line.local_amount && <p className="type-caption text-danger">{t("recons.ours", { amount: formatAmount(line.local_amount, line.currency, language) })}</p>}
                              </TableCell>
                              <TableCell className="tabular-nums"><bdi>{formatAmount(line.fee, line.currency, language)}</bdi></TableCell>
                              <TableCell className="tabular-nums"><bdi>{formatAmount(line.net, line.currency, language)}</bdi></TableCell>
                              <TableCell>{line.ref || line.txn_id ? <bdi dir="ltr" className="break-all font-mono type-caption">{line.ref || line.txn_id}</bdi> : "—"}</TableCell>
                              <TableCell>
                                <ToneBadge tone={MATCH_TONE[line.match_status]}>{t(`recons.matchStatuses.${line.match_status}`, { defaultValue: "—" })}</ToneBadge>
                                {line.note && <p className="type-caption text-fg-secondary"><bdi>{line.note}</bdi></p>}
                              </TableCell>
                              {canManage && !closed && (
                                <TableCell>
                                  {isOpenDifference(line.match_status) && <IconButton variant="ghost" aria-label={t("recons.acknowledge")} icon={<CheckCheck />} onClick={() => setAcking(line)} />}
                                </TableCell>
                              )}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  <Pager page={page} pageCount={pages} onPageChange={setPage} />
                </Card>
              </div>
            ),
          },
          {
            value: "missing",
            label: t("recons.missingAtProvider"),
            count: missing.length,
            content: (
              <Card title={t("recons.missingAtProvider")} description={t("recons.missingAtProviderHint")}>
                {missing.length === 0 ? (
                  <p className="type-body-sm text-fg-secondary">{t("recons.noMissing")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("common.amount")}</TableHead>
                          <TableHead>{t("intents.card")}</TableHead>
                          <TableHead>{t("common.date")}</TableHead>
                          <TableHead>{t("common.status")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {missing.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell><TableLink to={`/payments/intents/${row.id}`}><bdi className="tabular-nums">{formatAmount(row.amount, row.currency, language)}</bdi></TableLink></TableCell>
                            <TableCell><bdi dir="ltr">{cardLabel(row.card_brand, row.card_last4) ?? "—"}</bdi></TableCell>
                            <TableCell>{row.created_at ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                            <TableCell>{row.status ? <ToneBadge tone={INTENT_TONE[row.status]}>{t(`intents.statuses.${row.status}`, { defaultValue: "—" })}</ToneBadge> : "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Card>
            ),
          },
        ]}
      />
      {acking && recon && (
        <TextSheet
          title={t("recons.acknowledge")}
          description={t("recons.acknowledgeHint")}
          label={t("common.note")}
          submitLabel={t("recons.acknowledge")}
          onSubmit={async (note) => {
            await acknowledge.mutateAsync({ id: recon.id, lineId: acking.id, note });
            toast.success(t("recons.acknowledged"));
          }}
          onClose={() => setAcking(null)}
        />
      )}
      {closing && recon && (
        <TextSheet
          title={t("recons.close")}
          description={t("recons.closeHint")}
          label={t("common.note")}
          submitLabel={t("recons.close")}
          required={false}
          onSubmit={async (note) => {
            await close.mutateAsync({ id: recon.id, note: note || undefined });
            toast.success(t("recons.closedToast"));
          }}
          onClose={() => setClosing(false)}
        />
      )}
    </>
  );
}
