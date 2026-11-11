import {
  useState,
} from "react";

import {
  BarChart3,
  CheckCheck,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
  useNavigate,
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
  Combobox,
  FormField,
  InfoBanner,
  Input,
  Select,
  StatTile,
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
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  PUR,
} from "../purchasing-permissions";

import {
  useSuppliers,
} from "../suppliers/suppliers.queries";

import {
  fmtQty,
} from "./doc-common";

import {
  DocStatusBadge,
  StatusFilter,
} from "./doc-ui";

import {
  diffReasonKey,
  parseStatementCsv,
  reportRows,
  REPORTS,
  STATEMENT_STATUSES,
  statementBody,
  useDecideLine,
  useImportStatement,
  useReport,
  useStatement,
  useStatementAction,
  useStatements,
  type ParsedRow,
  type ReportColumn,
  type StatementLine,
} from "./statements";

const PAGE_SIZE = 25;

/*
 * ==========================================
 * SUPPLIER STATEMENTS — /purchasing/statements
 * ==========================================
 */
export function StatementsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canManage =
    useCan(PUR.statementManage);

  const list =
    useListUrlState(["status"]);

  const query =
    useStatements({ status: list.filters.status ?? undefined, page: list.page, limit: PAGE_SIZE });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <ListPageTemplate
        title={t("statements.title")}
        description={t("statements.description")}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("statements.add")}
            </Button>
          ) : undefined
        }
        filters={
          <StatusFilter
            statuses={STATEMENT_STATUSES}
            value={list.filters.status}
            onChange={(value) => list.setFilter("status", value)}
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
            <FileSpreadsheet
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("statements.empty"),
          description: t("statements.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.supplier")}</TableHead>
                <TableHead>{t("statements.date")}</TableHead>
                <TableHead className="text-end">{t("statements.closing")}</TableHead>
                <TableHead className="text-end">{t("statements.book")}</TableHead>
                <TableHead className="text-end">{t("statements.openLines")}</TableHead>
                <TableHead>{t("docs.fields.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(query.data?.items ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      to={`/purchasing/statements/${row.id}`}
                      className="font-semibold text-fg hover:text-brand-primary hover:underline"
                    >
                      <bdi>{row.supplier_name ?? "—"}</bdi>
                    </Link>
                  </TableCell>
                  <TableCell>{formatDate(row.statement_date, locale)}</TableCell>
                  <TableCell className="text-end"><Amount value={row.closing_balance} /></TableCell>
                  <TableCell className="text-end">{row.book_balance === null ? "—" : <Amount value={row.book_balance} />}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.open_lines ?? 0}</TableCell>
                  <TableCell><DocStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <ImportSheet onOpenChange={() => setCreating(false)} />}
    </>
  );
}

function ImportSheet({
  onOpenChange,
}: {
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const navigate =
    useNavigate();

  const create =
    useImportStatement();

  const showError =
    useErrorToast();

  const suppliers =
    useSuppliers({ page: 1, limit: 100 });

  const [
    values,
    setValues,
  ] =
    useState({ supplier_id: "", statement_date: todayDay(), period_from: "", period_to: "", closing_balance: "", notes: "" });

  const [
    parsed,
    setParsed,
  ] =
    useState<{ name: string; rows: ParsedRow[]; badLines: number[]; missingColumns: boolean } | null>(null);

  const set =
    (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));

  const fileIsGood =
    parsed && !parsed.missingColumns && parsed.badLines.length === 0;

  const body =
    fileIsGood ? statementBody(values, parsed.rows) : null;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("statements.add")}
      description={t("statements.formDescription")}
      submitLabel={t("statements.import")}
      submitDisabled={!body}
      isSubmitting={create.isPending}
      isDirty
      onSubmit={async () => {
        if (!body) return;

        try {
          const saved = await create.mutateAsync(body);

          toast.success(t("statements.imported"));
          onOpenChange();
          navigate(`/purchasing/statements/${saved.id}`);
        } catch (error) {
          showError(error);
        }
      }}
      size="md"
    >
      <FormField
        id="statement-supplier"
        label={t("docs.fields.supplier")}
        required
      >
        <Combobox
          id="statement-supplier"
          value={values.supplier_id}
          placeholder={t("docs.pickSupplier")}
          emptyLabel={t("docs.noSuppliers")}
          onValueChange={(supplier_id) => set({ supplier_id })}
          options={(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="statement-date"
          label={t("statements.date")}
          required
        >
          <Input
            id="statement-date"
            type="date"
            value={values.statement_date}
            onChange={(event) => set({ statement_date: event.target.value })}
          />
        </FormField>
        <FormField
          id="statement-closing"
          label={t("statements.closing")}
          required
        >
          <Input
            id="statement-closing"
            inputMode="decimal"
            dir="ltr"
            value={values.closing_balance}
            onChange={(event) => set({ closing_balance: event.target.value })}
          />
        </FormField>
        <FormField
          id="statement-from"
          label={t("score.from")}
        >
          <Input
            id="statement-from"
            type="date"
            value={values.period_from}
            onChange={(event) => set({ period_from: event.target.value })}
          />
        </FormField>
        <FormField
          id="statement-to"
          label={t("score.to")}
        >
          <Input
            id="statement-to"
            type="date"
            value={values.period_to}
            onChange={(event) => set({ period_to: event.target.value })}
          />
        </FormField>
      </div>
      <FormField
        id="statement-file"
        label={t("statements.file")}
        description={t("statements.fileHint")}
        required
      >
        <Input
          id="statement-file"
          type="file"
          accept=".csv,.txt,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0];

            if (!file) {
              setParsed(null);

              return;
            }

            void file.text().then((text) => setParsed({ name: file.name, ...parseStatementCsv(text) }));
          }}
        />
      </FormField>
      {parsed?.missingColumns && (
        <InfoBanner
          tone="danger"
          icon={<TriangleAlert />}
          title={t("statements.badFile")}
          description={t("statements.fileHint")}
        />
      )}
      {parsed && parsed.badLines.length > 0 && (
        <InfoBanner
          tone="danger"
          icon={<TriangleAlert />}
          title={t("statements.badLines", { lines: parsed.badLines.slice(0, 10).join("، ") })}
        />
      )}
      {fileIsGood && <p className="type-body-sm text-fg-secondary">{t("statements.rowsRead", { count: parsed.rows.length })}</p>}
      <FormField
        id="statement-notes"
        label={t("docs.fields.notes")}
      >
        <Textarea
          id="statement-notes"
          rows={2}
          maxLength={500}
          value={values.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

export function StatementDetailPage() {
  const {
    statementId = "",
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
    useStatement(statementId);

  const action =
    useStatementAction();

  const decide =
    useDecideLine();

  const showError =
    useErrorToast();

  const canManage =
    useCan(PUR.statementManage);

  const statement =
    query.data;

  const [
    notes,
    setNotes,
  ] =
    useState<Record<string, string>>({});

  const editable =
    canManage && statement?.status !== "closed";

  const notFound =
    query.isError && toApiError(query.error).code === "STATEMENT_NOT_FOUND";

  const decideLine =
    (line: StatementLine, match_status: "matched" | "pending_review") => {
      const note = (notes[line.id] ?? line.note ?? "").trim();

      decide
        .mutateAsync({ id: statementId, lineId: line.id, body: { match_status, ...(note ? { note } : {}) } })
        .then(() => toast.success(t("statements.decided")))
        .catch(showError);
    };

  const lineCell =
    (line: StatementLine) => (
      <>
        <span
          dir="ltr"
          className="font-medium text-fg"
        >
          {line.reference ?? "—"}
        </span>
        <span className="block type-caption text-fg-muted">
          {t(`statements.kinds.${line.kind}`)}
          {line.line_date ? ` · ${formatDate(line.line_date, locale)}` : ""}
        </span>
      </>
    );

  return (
    <DetailPageTemplate
      status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !statement ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      back={{ to: "/purchasing/statements", label: t("statements.title") }}
      tabsLabel={t("docs.tabsLabel")}
      header={{
        title: <bdi>{statement?.supplier_name ?? t("statements.one")}</bdi>,
        subtitle: statement ? formatDate(statement.statement_date, locale) : undefined,
        badges: statement ? <DocStatusBadge status={statement.status} /> : undefined,
        actions: statement && editable ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              isLoading={action.isPending}
              loadingText={t("common.saving")}
              onClick={() => {
                action
                  .mutateAsync({ id: statement.id, action: "match" })
                  .then(() => toast.success(t("statements.rematched")))
                  .catch(showError);
              }}
            >
              <RefreshCw
                aria-hidden="true"
                className="size-4"
              />
              {t("statements.rematch")}
            </Button>
            <Button
              isLoading={action.isPending}
              loadingText={t("common.saving")}
              onClick={() => {
                action
                  .mutateAsync({ id: statement.id, action: "close" })
                  .then(() => toast.success(t("statements.closed")))
                  .catch(showError);
              }}
            >
              <CheckCheck
                aria-hidden="true"
                className="size-4"
              />
              {t("statements.close")}
            </Button>
          </div>
        ) : undefined,
      }}
      tabs={
        statement
          ? [
              {
                value: "review",
                label: t("statements.review"),
                count: statement.discrepancies.length,
                content: (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <StatTile
                        icon={<FileSpreadsheet />}
                        label={t("statements.closing")}
                        value={<Amount value={statement.closing_balance} />}
                      />
                      <StatTile
                        icon={<BarChart3 />}
                        label={t("statements.book")}
                        value={statement.book_balance === null ? "—" : <Amount value={statement.book_balance} />}
                      />
                      <StatTile
                        icon={<TriangleAlert />}
                        label={t("statements.difference")}
                        value={statement.difference === null ? "—" : <Amount value={statement.difference} />}
                      />
                    </div>
                    <p className="type-caption text-fg-secondary">{t("statements.bookHint")}</p>
                    <p className="type-body-sm text-fg-secondary">{t("statements.summary", { matched: statement.summary.matched, review: statement.summary.pending_review, unmatched: statement.summary.unmatched, total: statement.summary.total_lines })}</p>
                    {statement.discrepancies.length === 0 ? (
                      <InfoBanner
                        tone="success"
                        icon={<CheckCheck />}
                        title={t("statements.allMatched")}
                      />
                    ) : (
                      <div className="overflow-x-auto rounded-card border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("statements.reference")}</TableHead>
                              <TableHead className="text-end">{t("statements.amount")}</TableHead>
                              <TableHead>{t("statements.why")}</TableHead>
                              <TableHead className="min-w-64">{t("statements.note")}</TableHead>
                              {editable && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {statement.discrepancies.map((line) => (
                              <TableRow key={line.id}>
                                <TableCell>{lineCell(line)}</TableCell>
                                <TableCell className="text-end"><Amount value={line.amount} /></TableCell>
                                <TableCell>
                                  <Badge variant={line.match_status === "unmatched" ? "danger" : "warning"}>{t(`statements.lineStatus.${line.match_status}`)}</Badge>
                                  {diffReasonKey(line.diff_reason) && <span className="block type-caption text-fg-muted">{t(diffReasonKey(line.diff_reason) ?? "")}</span>}
                                </TableCell>
                                <TableCell>
                                  {editable ? (
                                    <Input
                                      aria-label={t("statements.note")}
                                      maxLength={300}
                                      value={notes[line.id] ?? line.note ?? ""}
                                      onChange={(event) => setNotes((current) => ({ ...current, [line.id]: event.target.value }))}
                                      onBlur={() => {
                                        if ((notes[line.id] ?? "").trim() && notes[line.id] !== line.note) decideLine(line, "pending_review");
                                      }}
                                    />
                                  ) : (
                                    (line.note ?? "—")
                                  )}
                                </TableCell>
                                {editable && (
                                  <TableCell>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => decideLine(line, "matched")}
                                    >
                                      {t("statements.confirm")}
                                    </Button>
                                  </TableCell>
                                )}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                ),
              },
              {
                value: "matched",
                label: t("statements.matched"),
                count: statement.matched.length,
                content: (
                  <div className="overflow-x-auto rounded-card border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("statements.reference")}</TableHead>
                          <TableHead className="text-end">{t("statements.amount")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {statement.matched.map((line) => (
                          <TableRow key={line.id}>
                            <TableCell>{lineCell(line)}</TableCell>
                            <TableCell className="text-end"><Amount value={line.amount} /></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ),
              },
              {
                value: "missing",
                label: t("statements.missing"),
                count: statement.missing_from_statement.length,
                content: (
                  <div className="space-y-2">
                    <p className="type-body-sm text-fg-secondary">{t("statements.missingHint")}</p>
                    <div className="overflow-x-auto rounded-card border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("statements.reference")}</TableHead>
                            <TableHead>{t("statements.date")}</TableHead>
                            <TableHead className="text-end">{t("statements.amount")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {statement.missing_from_statement.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell dir="ltr">{row.reference ?? "—"}</TableCell>
                              <TableCell>{row.date ? formatDate(row.date, locale) : "—"}</TableCell>
                              <TableCell className="text-end"><Amount value={row.amount} /></TableCell>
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
  );
}

function ReportCell({
  column,
  value,
}: {
  column: ReportColumn;
  value: unknown;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  if (value === null || value === undefined || value === "") return <>—</>;

  switch (column.type) {
    case "amount":
      return <Amount value={String(value)} />;
    case "qty":
      return <span className="tabular-nums">{fmtQty(String(value))}</span>;
    case "pct":
      return <span dir="ltr" className="tabular-nums">{`${Number(value).toFixed(2)}%`}</span>;
    case "date":
      return <>{formatDate(String(value), locale)}</>;
    case "days":
      return <>{t("items.days", { count: Number(value) })}</>;
    case "number":
      return <span className="tabular-nums">{String(value)}</span>;
    case "docType":
      return <>{t(`reports.docTypes.${String(value)}`, { defaultValue: t("reports.docTypes.other") })}</>;
    default:
      return <bdi>{String(value)}</bdi>;
  }
}

/*
 * ==========================================
 * PURCHASING REPORTS — /purchasing/reports
 * ==========================================
 *
 * One page, the report picked at the top; each
 * shows only the filters it takes (§14).
 */
export function PurchasingReportsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const list =
    useListUrlState(["report", "from", "to", "asof", "supplier"]);

  const def =
    REPORTS.find((report) => report.id === list.filters.report) ?? REPORTS[0]!;

  const suppliers =
    useSuppliers({ page: 1, limit: 100 });

  const usesPeriod =
    def.filters.includes("period");

  const usesAsOf =
    def.filters.includes("asOf");

  const query =
    useReport(def, {
      from: usesPeriod ? (list.filters.from ?? undefined) : undefined,
      to: usesPeriod ? (list.filters.to ?? undefined) : undefined,
      as_of: usesAsOf ? (list.filters.asof ?? undefined) : undefined,
      supplier_id: list.filters.supplier ?? undefined,
      page: list.page,
      limit: 100,
    });

  const rows =
    reportRows(query.data, def);

  const total =
    Number(query.data?.total ?? rows.length);

  const pageCount =
    def.paged ? Math.max(1, Math.ceil(total / 100)) : 1;

  const note =
    def.id === "ap-aging" ? t("reports.notes.ap-aging") : def.id === "input-tax-ledger" ? t("reports.notes.input-tax-ledger") : null;

  return (
    <ListPageTemplate
      title={t("reports.title")}
      description={t("reports.description")}
      filters={
        <div className="flex flex-wrap items-end gap-3">
          <FormField
            id="report-pick"
            label={t("reports.report")}
            className="gap-1 sm:w-72"
          >
            <Select
              aria-label={t("reports.report")}
              dir={i18n.dir()}
              value={def.id}
              onValueChange={(report) => list.setFilters({ report, from: null, to: null, asof: null, page: null })}
              options={REPORTS.map((report) => ({ value: report.id, label: t(`reports.names.${report.id}`) }))}
            />
          </FormField>
          <FormField
            id="report-supplier"
            label={t("docs.fields.supplier")}
            className="gap-1 sm:w-56"
          >
            <Select
              aria-label={t("docs.fields.supplier")}
              dir={i18n.dir()}
              value={list.filters.supplier ?? "all"}
              onValueChange={(value) => list.setFilter("supplier", value === "all" ? null : value)}
              options={[{ value: "all", label: t("reports.allSuppliers") }, ...(suppliers.data?.items ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }))]}
            />
          </FormField>
          {usesPeriod && (
            <>
              <FormField
                id="report-from"
                label={t("score.from")}
                className="gap-1 sm:w-44"
              >
                <Input
                  id="report-from"
                  type="date"
                  value={list.filters.from ?? ""}
                  onChange={(event) => list.setFilter("from", event.target.value || null)}
                />
              </FormField>
              <FormField
                id="report-to"
                label={t("score.to")}
                className="gap-1 sm:w-44"
              >
                <Input
                  id="report-to"
                  type="date"
                  value={list.filters.to ?? ""}
                  onChange={(event) => list.setFilter("to", event.target.value || null)}
                />
              </FormField>
            </>
          )}
          {usesAsOf && (
            <FormField
              id="report-asof"
              label={t("reports.asOf")}
              className="gap-1 sm:w-44"
            >
              <Input
                id="report-asof"
                type="date"
                value={list.filters.asof ?? ""}
                onChange={(event) => list.setFilter("asof", event.target.value || null)}
              />
            </FormField>
          )}
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <BarChart3
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("reports.empty"),
      }}
      pagination={def.paged ? { page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage } : undefined}
    >
      {note && <p className="px-4 pt-3 type-caption text-fg-secondary">{note}</p>}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {def.columns.map((column) => (
                <TableHead
                  key={column.key}
                  className={column.type === "text" || column.type === "date" || column.type === "docType" ? undefined : "text-end"}
                >
                  {t(`reports.columns.${column.key}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={`${String(row[def.rowKey])}-${index}`}>
                {def.columns.map((column) => (
                  <TableCell
                    key={column.key}
                    className={column.type === "text" || column.type === "date" || column.type === "docType" ? undefined : "text-end"}
                  >
                    <ReportCell
                      column={column}
                      value={row[column.key]}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
