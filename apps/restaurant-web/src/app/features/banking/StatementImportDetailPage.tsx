import {
  useState,
} from "react";

import {
  ChevronLeft,
  ChevronRight,
  Link2,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  QueryErrorState,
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
  ConfirmDialog,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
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
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  BNK,
  useAutoMatch,
  useBankAccountNames,
  useStatementImport,
  useStatementLines,
  useVoidStatement,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  IMPORT_TONE,
  LINE_STATUSES,
  LINE_TONE,
  autoMatchBody,
  autoMatchProblems,
  lineDay,
  warningsOf,
  type AutoMatchValues,
} from "./banking.logic";

import type {
  AutoMatchResult,
  StatementLine,
} from "./banking-types";

import {
  Fact,
  FilterBox,
  ToneBadge,
} from "./banking-ui";

import {
  MatchSheet,
} from "./MatchSheet";

const LIMIT = 50;

function AutoMatchSheet({
  importId,
  onDone,
  onClose,
}: {
  importId: string;
  onDone: (result: AutoMatchResult) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const run = useAutoMatch();
  const [values, setValues] = useState<AutoMatchValues>({ threshold: "", window_days: "" });
  const [tried, setTried] = useState(false);
  const problems = autoMatchProblems(values);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("imports.autoMatch")}
      description={t("imports.autoMatchHint")}
      submitLabel={t("imports.runAutoMatch")}
      isSubmitting={run.isPending}
      isDirty={Boolean(values.threshold || values.window_days)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const result = await run.mutateAsync({ id: importId, body: autoMatchBody(values) });

          toast.success(t("imports.autoMatchDone"));
          onDone(result);
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="am-threshold" label={t("imports.threshold")} description={t("imports.thresholdHint")} error={tried && problems.threshold ? t(problems.threshold) : undefined}>
        <Input id="am-threshold" inputMode="numeric" dir="ltr" placeholder="85" value={values.threshold} onChange={(event) => setValues({ ...values, threshold: event.target.value.replace(/\D/g, "").slice(0, 3) })} />
      </FormField>
      <FormField id="am-window" label={t("imports.window")} description={t("imports.windowHint")} error={tried && problems.window_days ? t(problems.window_days) : undefined}>
        <Input id="am-window" inputMode="numeric" dir="ltr" value={values.window_days} onChange={(event) => setValues({ ...values, window_days: event.target.value.replace(/\D/g, "").slice(0, 2) })} />
      </FormField>
    </FormSheet>
  );
}

function LinesCard({
  importId,
  canMatch,
  voided,
}: {
  importId: string;
  canMatch: boolean;
  voided: boolean;
}) {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [matching, setMatching] = useState<StatementLine | null>(null);
  const query = useStatementLines(importId, { match_status: status === "all" ? undefined : status, page, limit: LIMIT });
  const rows = query.data ?? [];

  return (
    <Card
      title={t("imports.linesTitle")}
      aside={
        <FilterBox>
          <Select aria-label={t("imports.matchStatus")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...LINE_STATUSES.map((value) => ({ value, label: t(`imports.lineStatuses.${value}`) }))]} />
        </FilterBox>
      }
    >
      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("imports.noLines")}</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.date")}</TableHead>
                <TableHead>{t("common.description")}</TableHead>
                <TableHead>{t("common.amount")}</TableHead>
                <TableHead>{t("imports.balance")}</TableHead>
                <TableHead>{t("imports.matchStatus")}</TableHead>
                {canMatch && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatDay(lineDay(row), language)}</TableCell>
                  <TableCell>
                    <bdi>{row.description || "—"}</bdi>
                    {row.reference && <p className="type-caption text-fg-secondary"><bdi dir="ltr">{row.reference}</bdi></p>}
                  </TableCell>
                  <TableCell className={`tabular-nums ${(row.amount ?? "").startsWith("-") ? "text-danger" : "text-success"}`}>{format(row.amount, { signed: true })}</TableCell>
                  <TableCell className="tabular-nums">{row.balance ? format(row.balance) : "—"}</TableCell>
                  <TableCell>{row.match_status ? <ToneBadge tone={LINE_TONE[row.match_status]}>{t(`imports.lineStatuses.${row.match_status}`)}</ToneBadge> : "—"}</TableCell>
                  {canMatch && (
                    <TableCell>
                      {!voided && row.match_status === "unmatched" && <IconButton variant="ghost" aria-label={t("matches.manual")} icon={<Link2 />} onClick={() => setMatching(row)} />}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {(page > 1 || rows.length === LIMIT) && (
        <div className="flex items-center justify-end gap-2">
          <IconButton variant="outline" aria-label={t("common.previous")} icon={<ChevronRight className="ltr:rotate-180" />} disabled={page === 1} onClick={() => setPage(page - 1)} />
          <span className="type-body-sm tabular-nums text-fg-secondary">{page.toLocaleString(language)}</span>
          <IconButton variant="outline" aria-label={t("common.next")} icon={<ChevronLeft className="ltr:rotate-180" />} disabled={rows.length < LIMIT} onClick={() => setPage(page + 1)} />
        </div>
      )}
      {matching && <MatchSheet lineId={matching.id} amount={matching.amount} description={matching.description} onClose={() => setMatching(null)} />}
    </Card>
  );
}

/*
 * ==========================================
 * STATEMENT — /banking/statements/:id (W1 §4–§5)
 * ==========================================
 *
 * The file's period and balances, its warnings,
 * auto-matching (safe to run again), its lines
 * and matching one by hand.
 */
export function StatementImportDetailPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const showError = useBankingErrorToast();
  const banks = useBankAccountNames();
  const canMatch = useCan(BNK.reconCreate);
  const canVoid = useCan(BNK.importCreate);
  const voidImport = useVoidStatement();
  const query = useStatementImport(id);
  const [autoMatching, setAutoMatching] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [result, setResult] = useState<AutoMatchResult | null>(null);
  const row = query.data;
  const warnings = warningsOf(row?.warnings);
  const voided = row?.status === "voided";
  const notFound = query.isError && toApiError(query.error).status === 404;

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/banking/statements", label: t("imports.back") }}
        tabsLabel={t("imports.title")}
        header={{
          title: row ? t("common.range", { from: formatDay(row.period_start, language), to: formatDay(row.period_end, language) }) : "",
          subtitle: row ? <bdi>{banks.nameOf(row.bank_account_id)}</bdi> : undefined,
          status: row ? <ToneBadge tone={IMPORT_TONE[row.status]}>{t(`imports.statuses.${row.status}`, { defaultValue: "—" })}</ToneBadge> : undefined,
          actions:
            row && !voided && (canMatch || canVoid) ? (
              <div className="flex flex-wrap gap-2">
                {canMatch && <Button onClick={() => setAutoMatching(true)}>{t("imports.autoMatch")}</Button>}
                {canVoid && <Button variant="destructive-outline" onClick={() => setVoiding(true)}>{t("imports.void")}</Button>}
              </div>
            ) : undefined,
        }}
        notices={
          <>
            {result && (
              <InfoBanner
                tone="success"
                title={t("imports.resultTitle", { count: result.processed })}
                description={t("imports.resultHint", { matched: result.matched, suggested: result.suggested, ambiguous: result.ambiguous, unmatched: result.unmatched })}
              />
            )}
            {warnings.length > 0 && (
              <InfoBanner
                tone="warning"
                title={t("imports.warnings", { count: warnings.length })}
                description={
                  <ul className="mt-1 list-inside list-disc space-y-0.5">
                    {warnings.slice(0, 10).map((warning, index) => <li key={`${warning}-${index}`}><bdi>{warning}</bdi></li>)}
                  </ul>
                }
              />
            )}
          </>
        }
        tabs={[
          {
            value: "lines",
            label: t("imports.linesTitle"),
            content: row && (
              <div className="space-y-4">
                <Card title={t("imports.summary")}>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("imports.opening")} value={<span className="tabular-nums">{row.opening_balance ? format(row.opening_balance) : "—"}</span>} />
                    <Fact label={t("imports.closing")} value={<span className="font-bold tabular-nums">{row.closing_balance ? format(row.closing_balance) : "—"}</span>} />
                    <Fact label={t("imports.lines")} value={(row.line_count ?? 0).toLocaleString(language)} />
                    {row.file_name && <Fact label={t("imports.file")} value={<bdi dir="ltr">{row.file_name}</bdi>} />}
                    {row.file_format && <Fact label={t("imports.format")} value={t(`imports.formats.${row.file_format}`, { defaultValue: row.file_format.toUpperCase() })} />}
                    {row.created_at && <Fact label={t("imports.importedAt")} value={formatDateTime(row.created_at, language)} />}
                  </dl>
                </Card>
                <LinesCard importId={row.id} canMatch={canMatch} voided={voided} />
              </div>
            ),
          },
        ]}
      />
      {autoMatching && row && <AutoMatchSheet importId={row.id} onDone={setResult} onClose={() => setAutoMatching(false)} />}
      {voiding && row && (
        <ConfirmDialog
          open
          onOpenChange={() => setVoiding(false)}
          title={t("imports.void")}
          description={t("imports.voidHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("imports.void")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await voidImport.mutateAsync(row.id);
            toast.success(t("imports.voided"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
