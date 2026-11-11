import {
  useState,
  type ReactNode,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  formatMoney,
} from "../../../lib/money";

import {
  BookPicker,
} from "../../accounting/components/book-picker";

import {
  useBookParam,
} from "../../accounting/components/use-book-param";

import {
  normalizeTable,
  offeredFormats,
  type FileFormat,
} from "./centre-logic";

import {
  fetchFile,
  printTable,
  useHubJson,
  useOutputSettings,
} from "./centre.api";

import {
  BranchSelect,
  DateInput,
  DownloadBar,
  Panel,
  PrintBar,
  ReportTableView,
} from "./centre-ui";

import {
  HUB_TABS,
  hubDates,
  hubRequest,
  indentOf,
  type HubTab,
} from "./financial-hub-logic";

import {
  buildPrintBody,
  hubPrintTable,
  printFilters,
  type PrintOrientation,
} from "./print-logic";

/*
 * ==========================================
 * FINANCIAL REPORTS HUB — /reports/financial
 * (R2 §2.1–2.3, §3)
 * ==========================================
 *
 * The three new ledger reports (trial balance
 * by level, year over year, post-closing trial
 * balance) and the two tax screens, each with
 * its file in every enabled format and a direct
 * print of the table shown (R1 §4).
 */
type Row = Record<string, unknown>;

function Money({ value }: { value: unknown }) {
  const locale = i18n.resolvedLanguage ?? "en";

  return <bdi className="tabular-nums">{formatMoney(value as string, locale, 3)}</bdi>;
}

function Cell({ children, numeric = false }: { children: ReactNode; numeric?: boolean }) {
  return <TableCell className={numeric ? "text-end tabular-nums" : undefined}>{children}</TableCell>;
}

function AccountName({ row }: { row: Row }) {
  return (
    <span className="inline-flex items-center gap-2" style={{ paddingInlineStart: `${indentOf(row.level)}rem` }}>
      <bdi dir="ltr" className="type-caption text-fg-secondary">{String(row.code ?? "")}</bdi>
      <bdi className={row.has_children ? "font-semibold" : undefined}>{String(row.name ?? "")}</bdi>
    </span>
  );
}

function LevelsView({ data, onDeeper }: { data: Row; onDeeper: () => void }) {
  const { t } = useTranslation("restaurant/reports");
  const rows = (Array.isArray(data.rows) ? data.rows : []) as Row[];
  const totals = (data.totals ?? {}) as Row;
  const cols = ["opening_debit", "opening_credit", "period_debit", "period_credit", "closing_debit", "closing_credit"];

  return (
    <div className="space-y-3">
      {data.is_balanced === false && <InfoBanner tone="danger" title={t("financial.notBalanced")} description={t("financial.difference", { value: formatMoney(data.difference as string, i18n.resolvedLanguage ?? "en", 3) })} />}
      <div className="overflow-x-auto rounded-card border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("financial.account")}</TableHead>
              {cols.map((col) => <TableHead key={col} className="text-end">{t(`financial.cols.${col}`)}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={String(row.account_id ?? index)}>
                <Cell>
                  <AccountName row={row} />
                  {row.collapsed === true && (
                    <Button size="sm" variant="ghost" className="ms-2" onClick={onDeeper}>{t("financial.expand")}</Button>
                  )}
                </Cell>
                {cols.map((col) => <Cell key={col} numeric><Money value={row[col]} /></Cell>)}
              </TableRow>
            ))}
            <TableRow className="bg-surface-muted font-semibold">
              <Cell>{t("centre.table.total")}</Cell>
              {cols.map((col) => <Cell key={col} numeric><Money value={totals[col]} /></Cell>)}
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function YoyView({ data }: { data: Row }) {
  const { t } = useTranslation("restaurant/reports");
  const rows = (Array.isArray(data.rows) ? data.rows : []) as Row[];
  const net = (data.net_result ?? null) as Row | null;
  const pct = (value: unknown) => (value === null || value === undefined ? "—" : `${new Intl.NumberFormat(i18n.resolvedLanguage ?? "en", { maximumFractionDigits: 1 }).format(Number(value))}%`);

  return (
    <div className="space-y-3">
      {net && (
        <dl className="grid gap-3 sm:grid-cols-4">
          {(["current", "prior", "change"] as const).map((key) => (
            <div key={key} className="rounded-card border border-border p-3">
              <dt className="type-caption text-fg-secondary">{t(`financial.net.${key}`)}</dt>
              <dd className="type-body font-semibold"><Money value={net[key]} /></dd>
            </div>
          ))}
          <div className="rounded-card border border-border p-3">
            <dt className="type-caption text-fg-secondary">{t("financial.net.change_pct")}</dt>
            <dd className="type-body font-semibold tabular-nums"><bdi>{pct(net.change_pct)}</bdi></dd>
          </div>
        </dl>
      )}
      <div className="overflow-x-auto rounded-card border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("financial.account")}</TableHead>
              <TableHead>{t("financial.basis")}</TableHead>
              <TableHead className="text-end">{t("financial.cols.current")}</TableHead>
              <TableHead className="text-end">{t("financial.cols.prior")}</TableHead>
              <TableHead className="text-end">{t("financial.cols.change")}</TableHead>
              <TableHead className="text-end">{t("financial.cols.change_pct")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={String(row.account_id ?? index)}>
                <Cell><AccountName row={row} /></Cell>
                <Cell>{t(`financial.bases.${row.basis === "closing" ? "closing" : "period"}`)}</Cell>
                <Cell numeric><Money value={row.current} /></Cell>
                <Cell numeric><Money value={row.prior} /></Cell>
                <Cell numeric><Money value={row.change} /></Cell>
                <Cell numeric><bdi>{pct(row.change_pct)}</bdi></Cell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function PostClosingView({ data }: { data: Row }) {
  const { t } = useTranslation("restaurant/reports");
  const rows = (Array.isArray(data.rows) ? data.rows : []) as Row[];
  const warnings = (Array.isArray(data.warnings) ? data.warnings : []) as (string | { code?: string })[];
  const codes = warnings.map((warning) => (typeof warning === "string" ? warning : (warning.code ?? ""))).filter(Boolean);

  return (
    <div className="space-y-3">
      {codes.includes("YEAR_NOT_CLOSED") && (
        <InfoBanner tone="danger" title={t("financial.warnings.YEAR_NOT_CLOSED")} description={t("financial.pnlRemaining", { value: formatMoney(data.pnl_remaining as string, i18n.resolvedLanguage ?? "en", 3) })} />
      )}
      {codes.includes("NO_CLOSE_RECORD") && <InfoBanner tone="warning" title={t("financial.warnings.NO_CLOSE_RECORD")} />}
      <div className="overflow-x-auto rounded-card border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("financial.account")}</TableHead>
              <TableHead className="text-end">{t("financial.cols.debit")}</TableHead>
              <TableHead className="text-end">{t("financial.cols.credit")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={String(row.account_id ?? index)}>
                <Cell><AccountName row={row} /></Cell>
                <Cell numeric><Money value={row.debit} /></Cell>
                <Cell numeric><Money value={row.credit} /></Cell>
              </TableRow>
            ))}
            <TableRow className="bg-surface-muted font-semibold">
              <Cell>{t("centre.table.total")}</Cell>
              <Cell numeric><Money value={data.total_debit} /></Cell>
              <Cell numeric><Money value={data.total_credit} /></Cell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SalesTaxView({ data }: { data: Row }) {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const reconciliation = (data.reconciliation ?? {}) as Row;
  const columns = ["document_type", "document_number", "document_date", "party_name", "treatment", "tax_rate", "taxable_base", "tax_amount", "net_amount"];
  const types: Record<string, string> = { document_date: "date", tax_rate: "percent", taxable_base: "money", tax_amount: "money", net_amount: "money" };
  const table = normalizeTable({ columns: columns.map((key) => ({ key, label: t(`financial.tax.${key}`), label_en: t(`financial.tax.${key}`), type: types[key] ?? "text" })), rows: data.rows, truncated: data.truncated }, language);

  return (
    <div className="space-y-3">
      {Boolean(reconciliation.status) && reconciliation.status !== "reconciled" && (
        <InfoBanner tone="warning" title={t(`financial.reconciliation.${reconciliation.status === "accounts_not_mapped" ? "accounts_not_mapped" : "differences"}`)} />
      )}
      <ReportTableView table={table} />
    </div>
  );
}

function DeclarationView({ data }: { data: Row }) {
  const { t } = useTranslation("restaurant/reports");
  const computed = (data.computed ?? {}) as Row;
  const boxes = (Array.isArray(computed.boxes) ? computed.boxes : []) as Row[];

  return (
    <div className="space-y-3">
      <InfoBanner tone="info" title={t("financial.notOfficial")} description={typeof data.notice === "string" ? data.notice : undefined} />
      <ul className="divide-y divide-table-divider rounded-card border border-border">
        {boxes.map((box, index) => (
          <li key={String(box.code ?? index)} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="type-body-sm text-fg"><bdi>{String((i18n.resolvedLanguage ?? "en").startsWith("ar") ? (box.label_ar ?? box.label ?? "") : (box.label ?? box.label_ar ?? ""))}</bdi></span>
            <Money value={box.amount ?? box.value} />
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 bg-surface-muted px-4 py-3 font-semibold">
          <span>{t("financial.netPayable")}</span>
          <Money value={computed.net_payable} />
        </li>
      </ul>
    </div>
  );
}

export function FinancialHubPage() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const { book, bookId, openBooks, setBook } = useBookParam();
  const settings = useOutputSettings();
  const [tab, setTab] = useState<HubTab>("levels");
  const [branch, setBranch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [asOf, setAsOf] = useState("");
  const [depth, setDepth] = useState(2);
  const [hideZero, setHideZero] = useState(true);
  const [form, setForm] = useState("JO_GST");
  const request = hubRequest(tab, { bookId, branch, from, to, asOf, depth, hideZero, form });
  const query = useHubJson<Row>(request.path, request.params, request.ready);
  const dates = hubDates(tab);
  const { branches } = useBranchContext();

  const print = (orientation: PrintOrientation) => {
    const data = (query.data ?? {}) as Row;
    const printed = hubPrintTable(tab, data, (key) => t(key), language);
    const filters = printFilters([
      [t("centre.print.book"), book && !book.isMother ? book.branchName : ""],
      ...(dates === "asOf" ? [[t("financial.asOf"), asOf] as const] : [[t("common.from"), from] as const, [t("common.to"), to] as const]),
      [t("common.branch"), branch ? (branches.find((item) => item.id === branch)?.name ?? "") : t("common.allBranches")],
      [t("financial.depth"), tab === "levels" || tab === "yoy" ? t("financial.level", { level: depth }) : ""],
      [t("financial.form"), tab === "declaration" ? t(`financial.forms.${form}`) : ""],
      [t("financial.hideZero"), tab !== "salesTax" && tab !== "declaration" && hideZero ? t("centre.print.yes") : ""],
    ]);

    return printTable(buildPrintBody({ title: t(`financial.tabs.${tab}`), filters, table: printed, totalsLabel: printed.totalsLabel, language, orientation, branchId: branch || null }));
  };

  return (
    <section className="space-y-5">
      <PageHeader title={t("financial.title")} description={t("financial.description")} />
      <Tabs dir={i18n.dir()} value={tab} onValueChange={(value) => setTab(value as HubTab)}>
        <TabsList aria-label={t("financial.title")}>
          {HUB_TABS.map((key) => <TabsTrigger key={key} value={key}>{t(`financial.tabs.${key}`)}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      <BookPicker id="hub-book" books={openBooks} value={book} onChange={setBook} />
      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4">
        {dates === "asOf" ? (
          <DateInput id="hub-asof" label={t("financial.asOf")} value={asOf} onChange={setAsOf} />
        ) : (
          <>
            <DateInput id="hub-from" label={t("common.from")} value={from} onChange={setFrom} required={dates === "required"} />
            <DateInput id="hub-to" label={t("common.to")} value={to} onChange={setTo} required={dates === "required"} />
          </>
        )}
        <BranchSelect id="hub-branch" label={t("common.branch")} value={branch} onChange={setBranch} />
        {(tab === "levels" || tab === "yoy") && (
          <div className="space-y-1">
            <p className="type-caption text-fg-secondary">{t("financial.depth")}</p>
            <Select aria-label={t("financial.depth")} dir={i18n.dir()} value={String(depth)} onValueChange={(value) => setDepth(Number(value))} options={[1, 2, 3, 4].map((value) => ({ value: String(value), label: t("financial.level", { level: value }) }))} />
          </div>
        )}
        {tab === "declaration" && (
          <div className="space-y-1">
            <p className="type-caption text-fg-secondary">{t("financial.form")}</p>
            <Select aria-label={t("financial.form")} dir={i18n.dir()} value={form} onValueChange={setForm} options={["JO_GST", "JO_SPECIAL"].map((value) => ({ value, label: t(`financial.forms.${value}`) }))} />
          </div>
        )}
        {tab !== "salesTax" && tab !== "declaration" && (
          <label className="flex items-center gap-3 type-body-sm text-fg">
            <Switch checked={hideZero} onCheckedChange={setHideZero} />
            {t("financial.hideZero")}
          </label>
        )}
      </div>
      <Panel
        title={t(`financial.tabs.${tab}`)}
        aside={
          <div className="flex flex-wrap items-end gap-2">
            <PrintBar disabled={!request.ready || !query.isSuccess || query.isPlaceholderData} onPrint={print} />
            <DownloadBar
              formats={offeredFormats(null, settings.data?.enabled_formats)}
              disabled={!request.ready}
              onDownload={(format: FileFormat) => fetchFile("get", request.exportPath, { ...request.params, format, lang: language.startsWith("ar") ? "ar" : "en" }, `${tab}.${format}`)}
            />
          </div>
        }
      >
        {!request.ready ? (
          <p className="type-body-sm text-fg-secondary">{t("financial.pickPeriod")}</p>
        ) : query.isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : query.isError ? (
          <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : tab === "levels" ? (
          <LevelsView data={query.data} onDeeper={() => setDepth((current) => Math.min(4, current + 1))} />
        ) : tab === "yoy" ? (
          <YoyView data={query.data} />
        ) : tab === "postClosing" ? (
          <PostClosingView data={query.data} />
        ) : tab === "salesTax" ? (
          <SalesTaxView data={query.data} />
        ) : (
          <DeclarationView data={query.data} />
        )}
      </Panel>
    </section>
  );
}
