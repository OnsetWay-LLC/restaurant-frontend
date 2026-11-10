import {
  Fragment,
  useState,
} from "react";

import {
  BookOpenText,
  ChevronDown,
  ChevronUp,
  Download,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  Badge,
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ACC,
} from "../accounting-permissions";

import {
  Amount,
} from "../components/accounting-ui";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  documentLink,
  reconTone,
  roundingNotable,
} from "./tax-engine-logic";

import {
  downloadOutputLedger,
  useOutputLedger,
  type OutputDocument,
  type TreatmentAmounts,
} from "./tax-engine.api";

import {
  BranchSelect,
  Fact,
  Panel,
} from "./tax-engine-ui";

import {
  lang,
  useTx,
} from "./tax-engine-hooks";

const PAGE_SIZE = 100;

function lastMonth() {
  const now = new Date();
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  return { from: day(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: day(new Date(now.getFullYear(), now.getMonth(), 0)) };
}

const AMOUNT_COLUMNS = ["taxable_base", "zero_rated_amount", "exempt_amount", "unknown_amount", "tax_amount"] as const;

const COLUMN_KEY: Record<(typeof AMOUNT_COLUMNS)[number], string> = {
  taxable_base: "taxable",
  zero_rated_amount: "zero_rated",
  exempt_amount: "exempt",
  unknown_amount: "unknown",
  tax_amount: "tax",
};

/*
 * ==========================================
 * OUTPUT TAX LEDGER — /accounting/output-tax
 * ==========================================
 *
 * ACC Output Tax addendum §1: sales-side tax
 * from the documents (POS invoices / refunds,
 * sales invoices / credit notes / voids) on
 * the journal-entry date, the four treatment
 * columns + tax, the rates as sent (never
 * assumed), the reconciliation with the
 * general ledger and every document with its
 * lines. CSV export is a fetch + Blob (the
 * token rides in the header).
 */
export function OutputTaxLedgerPage() {
  const t = useTx();
  const showError = useAccountingErrorToast();
  const defaults = lastMonth();
  const list = useListUrlState(["from", "to", "branch"]);
  const { book, bookId, openBooks, books, setBook } = useBookParam();
  const from = list.filters.from ?? defaults.from;
  const to = list.filters.to ?? defaults.to;
  const branch = list.filters.branch ?? "";
  const page = list.page ?? 1;
  const params = { from, to, branch_id: branch || undefined, book_branch_id: bookId ?? undefined, page, page_size: PAGE_SIZE };
  const ledger = useOutputLedger(params, !books.isPending);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const data = ledger.data;
  const pages = data ? Math.max(1, Math.ceil(data.documents.total / (data.documents.page_size || PAGE_SIZE))) : 1;
  const recon = data?.reconciliation ?? null;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("outputTax.title")}
        description={t("outputTax.description")}
        actions={
          <Button
            variant="outline"
            isLoading={busy}
            disabled={!from || !to}
            onClick={async () => {
              setBusy(true);

              try {
                await downloadOutputLedger(params);
              } catch (error) {
                showError(error);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Download aria-hidden="true" className="size-4" />
            {t("outputTax.export")}
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <BookPicker id="output-tax-book" books={openBooks} value={book} onChange={setBook} />
        <FormField id="output-tax-branch" label={t("outputTax.branch")} className="gap-1 sm:w-56">
          <BranchSelect label={t("outputTax.allBranches")} value={branch} onChange={(id) => list.setFilters({ branch: id || null, page: null })} />
        </FormField>
        <FormField id="output-tax-from" label={t("reports.from")} className="gap-1 sm:w-44">
          <Input id="output-tax-from" type="date" dir="ltr" value={from} onChange={(event) => list.setFilters({ from: event.target.value || null, page: null })} />
        </FormField>
        <FormField id="output-tax-to" label={t("reports.to")} className="gap-1 sm:w-44">
          <Input id="output-tax-to" type="date" dir="ltr" value={to} onChange={(event) => list.setFilters({ to: event.target.value || null, page: null })} />
        </FormField>
      </div>

      <p className="type-caption text-fg-secondary">{t("outputTax.internalNote")}</p>

      {ledger.isPending ? (
        <Skeleton className="h-80 rounded-card" />
      ) : !data ? (
        <AccountingLoadError error={ledger.error ?? new Error("Unexpected answer")} onRetry={() => void ledger.refetch()} />
      ) : (
        <div className="space-y-4">
          <Panel title={t("outputTax.summary")}>
            {data.summary.length === 0 ? (
              <p className="px-4 py-6 type-body-sm text-fg-secondary">{t("outputTax.empty")}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("outputTax.treatment")}</TableHead>
                    <TableHead>{t("outputTax.rate")}</TableHead>
                    {AMOUNT_COLUMNS.map((column) => (
                      <TableHead key={column} className="text-end">{t(`outputTax.columns.${COLUMN_KEY[column]}`)}</TableHead>
                    ))}
                    <TableHead className="text-end">{t("outputTax.documents")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.summary.map((row, index) => (
                    <TableRow key={`${row.tax_treatment}-${row.tax_group_code ?? ""}-${row.tax_rate ?? ""}-${index}`} className={row.tax_treatment === "unknown" ? "bg-danger-soft/30" : ""}>
                      <TableCell>
                        <Badge variant={row.tax_treatment === "unknown" ? "danger" : "neutral"}>{t(`outputTax.treatments.${row.tax_treatment}`, { defaultValue: t("outputTax.treatments.unknown") })}</Badge>
                      </TableCell>
                      <TableCell><bdi dir="ltr">{row.tax_rate !== null && row.tax_rate !== undefined ? `${Number(row.tax_rate)}%` : "—"}</bdi></TableCell>
                      {AMOUNT_COLUMNS.map((column) => (
                        <TableCell key={column} className="text-end"><Amount value={row[column]} /></TableCell>
                      ))}
                      <TableCell className="text-end tabular-nums">{row.documents}</TableCell>
                    </TableRow>
                  ))}
                  <TotalsRow label={t("outputTax.total")} totals={data.totals} />
                </TableBody>
              </Table>
            )}
          </Panel>

          {data.summary.some((row) => row.tax_treatment === "unknown") && (
            <InfoBanner tone="danger" icon={<TriangleAlert />} title={t("outputTax.unknownTitle")} description={t("outputTax.unknownHint")} />
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={t("outputTax.byRate")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("outputTax.rate")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.columns.taxable")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.columns.tax")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.by_rate.map((row) => (
                    <TableRow key={row.rate}>
                      <TableCell><bdi dir="ltr">{`${Number(row.rate)}%`}</bdi></TableCell>
                      <TableCell className="text-end"><Amount value={row.taxable_base} /></TableCell>
                      <TableCell className="text-end"><Amount value={row.tax_amount} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Panel>
            <Panel title={t("outputTax.byType")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("outputTax.documentType")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.documents")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.net")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.columns.tax")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.by_document_type.map((row) => (
                    <TableRow key={row.document_type}>
                      <TableCell>{t(`outputTax.types.${row.document_type}`, { defaultValue: t("outputTax.types.other") })}</TableCell>
                      <TableCell className="text-end tabular-nums">{row.documents}</TableCell>
                      <TableCell className="text-end"><Amount value={row.net_amount} /></TableCell>
                      <TableCell className="text-end"><Amount value={row.tax_amount} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Panel>
          </div>

          {recon && (
            <Panel title={t("outputTax.reconTitle")} action={<Badge variant={reconTone(recon.status)}>{t(`outputTax.reconStatus.${recon.status}`, { defaultValue: t("outputTax.reconStatus.unknown") })}</Badge>}>
              <div className="space-y-3 p-4">
                {recon.status === "accounts_not_mapped" && <InfoBanner tone="danger" icon={<TriangleAlert />} title={t("outputTax.notMappedTitle")} description={t("outputTax.notMapped")} />}
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Fact label={t("outputTax.recon.ledger_report_tax")} value={<Amount value={recon.ledger_report_tax} />} />
                  <Fact label={t("outputTax.recon.gl_output_vat")} value={<Amount value={recon.gl_output_vat} />} />
                  <Fact label={t("outputTax.recon.difference")} value={<Amount value={recon.difference} strong />} />
                  <Fact label={t("outputTax.recon.documents_rounding")} value={<Amount value={recon.documents_rounding} />} />
                  <Fact label={t("outputTax.recon.other_gl_movements")} value={<Amount value={recon.other_gl_movements} />} />
                  <Fact label={t("outputTax.recon.documents_without_gl")} value={recon.documents_without_gl ?? 0} />
                  <Fact label={t("outputTax.recon.gl_net_sales")} value={<Amount value={recon.gl_net_sales} />} />
                  <Fact label={t("outputTax.recon.ledger_report_net")} value={<Amount value={recon.ledger_report_net} />} />
                </dl>
                {recon.status === "differences" && (recon.gl_by_source ?? []).length > 0 && (
                  <div className="space-y-2">
                    <p className="type-caption text-fg-secondary">{t("outputTax.bySourceHint")}</p>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("outputTax.source")}</TableHead>
                          <TableHead className="text-end">{t("outputTax.amount")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(recon.gl_by_source ?? []).map((row) => (
                          <TableRow key={`${row.source_module}-${row.entry_type}`}>
                            <TableCell>
                              {t(`outputTax.modules.${row.source_module}`, { defaultValue: t("outputTax.modules.other") })}
                              <span className="ms-2 type-caption text-fg-muted">{t(`outputTax.entryTypes.${row.entry_type}`, { defaultValue: "" })}</span>
                            </TableCell>
                            <TableCell className="text-end"><Amount value={row.amount} /></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </Panel>
          )}

          <Panel title={t("outputTax.documentsTitle", { count: data.documents.total })}>
            {data.documents.items.length === 0 ? (
              <p className="px-4 py-6 type-body-sm text-fg-secondary">{t("outputTax.empty")}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"><span className="sr-only">{t("outputTax.lines")}</span></TableHead>
                    <TableHead>{t("outputTax.document")}</TableHead>
                    <TableHead>{t("outputTax.party")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.net")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.columns.tax")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.glTax")}</TableHead>
                    <TableHead className="text-end">{t("outputTax.rounding")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.documents.items.map((doc) => {
                    const key = `${doc.document_type}-${doc.document_id}`;

                    return (
                      <Fragment key={key}>
                        <DocumentRow doc={doc} expanded={Boolean(open[key])} onToggle={() => setOpen((current) => ({ ...current, [key]: !current[key] }))} />
                        {open[key] && <DocumentLines doc={doc} />}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            )}
            {pages > 1 && (
              <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => list.setPage(page - 1)}>{t("outputTax.previous")}</Button>
                <span className="type-caption text-fg-secondary">{t("outputTax.pageOf", { page, pages })}</span>
                <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => list.setPage(page + 1)}>{t("outputTax.next")}</Button>
              </div>
            )}
          </Panel>
        </div>
      )}
    </section>
  );
}

function TotalsRow({ label, totals }: { label: string; totals: TreatmentAmounts }) {
  return (
    <TableRow className="bg-surface-muted/40">
      <TableCell colSpan={2} className="font-semibold">{label}</TableCell>
      {AMOUNT_COLUMNS.map((column) => (
        <TableCell key={column} className="text-end"><Amount value={totals[column]} strong /></TableCell>
      ))}
      <TableCell />
    </TableRow>
  );
}

function DocumentRow({ doc, expanded, onToggle }: { doc: OutputDocument; expanded: boolean; onToggle: () => void }) {
  const t = useTx();
  const canEntry = useCan(ACC.entryView);
  const link = documentLink(doc.document_type, doc.document_id);

  return (
    <TableRow>
      <TableCell>
        {(doc.lines ?? []).length > 0 && (
          <IconButton size="sm" variant="ghost" aria-label={expanded ? t("outputTax.hideLines") : t("outputTax.showLines")} aria-expanded={expanded} onClick={onToggle} icon={expanded ? <ChevronUp /> : <ChevronDown />} />
        )}
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          {link ? (
            <Link to={link} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"><bdi dir="ltr">{doc.document_number}</bdi></Link>
          ) : (
            <bdi dir="ltr" className="font-semibold">{doc.document_number}</bdi>
          )}
          <span className="type-caption text-fg-muted">
            {t(`outputTax.types.${doc.document_type}`, { defaultValue: t("outputTax.types.other") })} · {formatDay(doc.document_date, lang())}
          </span>
          {doc.journal_entry_id && canEntry && (
            <Link to={`/accounting/journal-entries/${doc.journal_entry_id}`} className="inline-flex items-center gap-1 type-caption text-primary underline-offset-4 hover:underline">
              <BookOpenText aria-hidden="true" className="size-3.5" />
              {t("outputTax.openEntry")}
            </Link>
          )}
        </div>
      </TableCell>
      <TableCell>{doc.party_name ?? "—"}</TableCell>
      <TableCell className="text-end"><Amount value={doc.net_amount} /></TableCell>
      <TableCell className="text-end"><Amount value={doc.tax_amount} /></TableCell>
      <TableCell className="text-end">{doc.gl_tax === null ? <Badge variant="warning">{t("outputTax.noEntry")}</Badge> : <Amount value={doc.gl_tax} />}</TableCell>
      <TableCell className={`text-end ${roundingNotable(doc.rounding) ? "text-warning" : ""}`}><Amount value={doc.rounding} muted={!roundingNotable(doc.rounding)} /></TableCell>
    </TableRow>
  );
}

function DocumentLines({ doc }: { doc: OutputDocument }) {
  const t = useTx();

  return (
    <TableRow>
      <TableCell colSpan={7} className="bg-surface-muted/30">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("outputTax.treatment")}</TableHead>
              <TableHead>{t("outputTax.rate")}</TableHead>
              {AMOUNT_COLUMNS.map((column) => (
                <TableHead key={column} className="text-end">{t(`outputTax.columns.${COLUMN_KEY[column]}`)}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {(doc.lines ?? []).map((line, index) => (
              <TableRow key={index}>
                <TableCell>
                  {t(`outputTax.treatments.${line.tax_treatment}`, { defaultValue: t("outputTax.treatments.unknown") })}
                  {line.exempted_by_decision && <Badge variant="info" className="ms-2">{t("outputTax.byDecision")}</Badge>}
                </TableCell>
                <TableCell><bdi dir="ltr">{line.tax_rate !== null && line.tax_rate !== undefined ? `${Number(line.tax_rate)}%` : "—"}</bdi></TableCell>
                {AMOUNT_COLUMNS.map((column) => (
                  <TableCell key={column} className="text-end"><Amount value={line[column]} /></TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCell>
    </TableRow>
  );
}
