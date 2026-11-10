import {
  useState,
} from "react";

import {
  Check,
  Combine,
  Unlink,
} from "lucide-react";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  ConfirmDialog,
  IconButton,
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
  useMoney,
} from "../../lib/money";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  BNK,
  useMatchAction,
  useMatches,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  MATCH_STATUSES,
  MATCH_TONE,
  matchActions,
  matchView,
  pageCount,
  scoreOf,
} from "./banking.logic";

import type {
  ReconciliationMatch,
} from "./banking-types";

import {
  BankAccountSelect,
  EntryLink,
  FilterBox,
  ReasonSheet,
  ToneBadge,
} from "./banking-ui";

const LIMIT = 50;

/*
 * ==========================================
 * MATCHES — /banking/matches (W1 §5)
 * ==========================================
 *
 * Statement lines paired with ledger lines:
 * suggestions below the threshold wait to be
 * confirmed; any match can be undone.
 */
export function MatchesPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const showError = useBankingErrorToast();
  const canCreate = useCan(BNK.reconCreate);
  const canApprove = useCan(BNK.reconApprove);
  const run = useMatchAction();
  const [account, setAccount] = useState("");
  const [status, setStatus] = useState("suggested");
  const [page, setPage] = useState(1);
  const [confirming, setConfirming] = useState<ReconciliationMatch | null>(null);
  const [unmatching, setUnmatching] = useState<ReconciliationMatch | null>(null);
  const query = useMatches({ bank_account_id: account || undefined, match_status: status === "all" ? undefined : status, page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const hasActions = canCreate || canApprove;

  return (
    <>
      <ListPageTemplate
        title={t("matches.title")}
        description={t("matches.description")}
        total={query.data?.total}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
            <FilterBox wide><BankAccountSelect value={account} onChange={(id) => { setAccount(id); setPage(1); }} withAll /></FilterBox>
            <FilterBox>
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...MATCH_STATUSES.map((value) => ({ value, label: t(`matches.statuses.${value}`) }))]} />
            </FilterBox>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(account) || status !== "suggested"}
        onClearFilters={() => { setAccount(""); setStatus("suggested"); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Combine aria-hidden="true" className="size-6" />, title: t("matches.empty"), description: t("matches.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("matches.line")}</TableHead>
                <TableHead>{t("common.amount")}</TableHead>
                <TableHead>{t("matches.entry")}</TableHead>
                <TableHead>{t("matches.method")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {hasActions && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const view = matchView(row);
                const score = scoreOf(row.confidence_score);
                const actions = matchActions(row.status, { create: canCreate, approve: canApprove });

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="type-body-sm text-fg">{formatDay(view.lineDate, language)}</span>
                      <p className="type-caption text-fg-secondary"><bdi>{view.lineDescription || "—"}</bdi>{view.lineReference ? <> · <bdi dir="ltr">{view.lineReference}</bdi></> : null}</p>
                    </TableCell>
                    <TableCell className="tabular-nums">{view.lineAmount ? format(view.lineAmount, { signed: true }) : "—"}</TableCell>
                    <TableCell>
                      <EntryLink id={view.entryId} label={view.entryNumber ?? undefined} />
                      {(view.entryDate || view.entryDescription) && (
                        <p className="type-caption text-fg-secondary">{[view.entryDate ? formatDay(view.entryDate, language) : null, view.entryDescription].filter(Boolean).join(" · ")}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="type-body-sm text-fg">{t(`matches.methods.${row.match_method}`, { defaultValue: "—" })}</span>
                      {score !== null && <div><Badge variant={score >= 85 ? "success" : "info"}>{t("matches.score", { score })}</Badge></div>}
                    </TableCell>
                    <TableCell><ToneBadge tone={MATCH_TONE[row.status]}>{t(`matches.statuses.${row.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
                    {hasActions && (
                      <TableCell>
                        <div className="flex gap-1">
                          {actions.includes("confirm") && <IconButton variant="ghost" aria-label={t("matches.confirm")} icon={<Check />} onClick={() => setConfirming(row)} />}
                          {actions.includes("unmatch") && <IconButton variant="ghost" aria-label={t("matches.unmatch")} icon={<Unlink />} onClick={() => setUnmatching(row)} />}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(null)}
          title={t("matches.confirm")}
          description={t("matches.confirmHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("matches.confirm")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await run.mutateAsync({ id: confirming.id, action: "confirm" });
            toast.success(t("matches.confirmed"));
          }}
          onConfirmError={showError}
        />
      )}
      {unmatching && (
        <ReasonSheet
          title={t("matches.unmatch")}
          description={t("matches.unmatchHint")}
          label={t("common.reason")}
          submitLabel={t("matches.unmatch")}
          destructive
          onSubmit={async (reason) => {
            await run.mutateAsync({ id: unmatching.id, action: "unmatch", reason });
            toast.success(t("matches.unmatched"));
          }}
          onClose={() => setUnmatching(null)}
        />
      )}
    </>
  );
}
