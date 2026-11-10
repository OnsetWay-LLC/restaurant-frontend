import {
  useState,
} from "react";

import {
  ListRestart,
  PackageX,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  fmtQty,
} from "../docs/doc-common";

import {
  StatusFilter,
} from "../docs/doc-ui";

import {
  Fact,
} from "../docs/RequestsPages";

import {
  PUR_GAPS,
  SUGGESTION_STATUSES,
  SUGGESTION_TONE,
  useDecideSuggestion,
  useReturnSuggestion,
  useReturnSuggestions,
  type ReturnSuggestion,
  type SuggestionStatus,
} from "../pur-gaps";

const PAGE_SIZE = 25;

function SuggestionBadge({
  status,
}: {
  status: SuggestionStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return <Badge variant={SUGGESTION_TONE[status] ?? "neutral"}>{t(`gaps.suggestions.status.${status}`)}</Badge>;
}

/*
 * ==========================================
 * RETURN SUGGESTIONS — /purchasing/return-suggestions
 * ==========================================
 *
 * FR-PUR-009: posting a receipt with rejected
 * quantities opens one draft suggestion. It
 * isn't a return document: what was rejected
 * never entered stock, so no stock or entry
 * moves. Confirm (tell the supplier) or
 * dismiss.
 */
export function ReturnSuggestionsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const list =
    useListUrlState(["status"]);

  const query =
    useReturnSuggestions({ status: list.filters.status ?? undefined, page: list.page, limit: PAGE_SIZE });

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <ListPageTemplate
      title={t("gaps.suggestions.title")}
      description={t("gaps.suggestions.description")}
      filters={
        <StatusFilter
          statuses={SUGGESTION_STATUSES.map((status) => status)}
          value={list.filters.status}
          onChange={(status) => list.setFilter("status", status)}
        />
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.filters.status)}
      onClearFilters={list.clearAll}
      isEmpty={(query.data?.items.length ?? 0) === 0}
      empty={{
        icon: (
          <PackageX
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("gaps.suggestions.empty"),
        description: t("gaps.suggestions.emptyHint"),
      }}
      pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("gaps.suggestions.receipt")}</TableHead>
              <TableHead>{t("docs.fields.supplier")}</TableHead>
              <TableHead>{t("gaps.suggestions.created")}</TableHead>
              <TableHead className="text-end">{t("gaps.suggestions.qty")}</TableHead>
              <TableHead>{t("docs.fields.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(query.data?.items ?? []).map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link
                    dir="ltr"
                    to={`/purchasing/return-suggestions/${row.id}`}
                    className="font-medium text-brand-primary hover:underline"
                  >
                    {row.grn_number}
                  </Link>
                </TableCell>
                <TableCell><bdi>{row.supplier_name ?? "—"}</bdi></TableCell>
                <TableCell>{formatDate(row.created_at, locale)}</TableCell>
                <TableCell className="text-end tabular-nums">{fmtQty(row.total_qty)}</TableCell>
                <TableCell><SuggestionBadge status={row.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}

export function ReturnSuggestionDetailPage() {
  const {
    suggestionId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const query =
    useReturnSuggestion(suggestionId);

  const canManage =
    useCan(PUR_GAPS.suggestionManage);

  const [
    deciding,
    setDeciding,
  ] =
    useState<"confirm" | "dismiss" | null>(null);

  const row =
    query.data;

  const notFound =
    query.isError && toApiError(query.error).code === "RETURN_SUGGESTION_NOT_FOUND";

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !row ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/purchasing/return-suggestions", label: t("gaps.suggestions.title") }}
        tabsLabel={t("docs.tabsLabel")}
        header={{
          title: <span dir="ltr">{row?.grn_number ?? ""}</span>,
          subtitle: row ? <bdi>{row.supplier_name ?? ""}</bdi> : undefined,
          status: row ? <SuggestionBadge status={row.status} /> : undefined,
          actions:
            row && row.status === "draft" && canManage ? (
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setDeciding("confirm")}>{t("gaps.suggestions.confirm")}</Button>
                <Button
                  variant="secondary"
                  onClick={() => setDeciding("dismiss")}
                >
                  {t("gaps.suggestions.dismiss")}
                </Button>
              </div>
            ) : undefined,
        }}
        tabs={
          row
            ? [
                {
                  value: "lines",
                  label: t("docs.lines"),
                  icon: (
                    <ListRestart
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <div className="space-y-4">
                      <dl className="grid gap-3 sm:grid-cols-3">
                        <Fact label={t("gaps.suggestions.created")} value={formatDate(row.created_at, locale)} />
                        <Fact label={t("gaps.suggestions.decidedAt")} value={row.decided_at ? formatDate(row.decided_at, locale) : "—"} />
                        <Fact label={t("gaps.suggestions.note")} value={row.decision_note ?? "—"} />
                      </dl>
                      <p className="type-body-sm text-fg-secondary">{t("gaps.suggestions.notReturn")}</p>
                      <div className="overflow-x-auto rounded-card border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("docs.fields.item")}</TableHead>
                              <TableHead className="text-end">{t("docs.fields.qty")}</TableHead>
                              <TableHead className="text-end">{t("receipts.unitCost")}</TableHead>
                              <TableHead>{t("receipts.rejectReason")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(row.lines ?? []).map((line) => (
                              <TableRow key={line.receipt_line_id}>
                                <TableCell><bdi>{line.item_name ?? "—"}</bdi></TableCell>
                                <TableCell className="text-end tabular-nums">
                                  {fmtQty(line.qty)}
                                  {line.uom_code ? <span dir="ltr">{` ${line.uom_code}`}</span> : null}
                                </TableCell>
                                <TableCell className="text-end">{line.unit_cost === null ? "—" : <Amount value={line.unit_cost} />}</TableCell>
                                <TableCell>
                                  <bdi>
                                    {line.reject_reason_code
                                      ? t(`receipts.rejectReasons.${line.reject_reason_code}`, { defaultValue: line.reject_reason ?? t("gaps.suggestions.otherReason") })
                                      : (line.reject_reason ?? "—")}
                                  </bdi>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  ),
                },
              ]
            : []
        }
      />

      {row && deciding && (
        <DecideDialog
          suggestion={row}
          decision={deciding}
          onOpenChange={() => setDeciding(null)}
        />
      )}
    </>
  );
}

function DecideDialog({
  suggestion,
  decision,
  onOpenChange,
}: {
  suggestion: ReturnSuggestion;
  decision: "confirm" | "dismiss";
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const decide =
    useDecideSuggestion();

  const showError =
    useErrorToast();

  const [
    note,
    setNote,
  ] =
    useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(`gaps.suggestions.${decision}Title`, { number: suggestion.grn_number })}
      description={t(`gaps.suggestions.${decision}Description`)}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(`gaps.suggestions.${decision}`)}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant={decision === "dismiss" ? "destructive" : "primary"}
      onConfirm={async () => {
        await decide.mutateAsync({ id: suggestion.id, decision, note });
        toast.success(t(`gaps.suggestions.${decision}ed`));
      }}
      onConfirmError={showError}
    >
      <FormField
        id="suggestion-note"
        label={t("gaps.suggestions.note")}
      >
        <Textarea
          id="suggestion-note"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}
