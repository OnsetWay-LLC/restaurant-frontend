import type {
  ReactNode,
} from "react";

import {
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  CircleMinus,
  CircleX,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  InfoBanner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  Amount,
} from "../components/accounting-ui";

import {
  useDay,
} from "../n7-hooks";

import {
  EntryLink,
  Fact,
} from "../n7-ui";

import {
  accountLabels,
  amountOf,
  differenceOf,
  kindKey,
  movementTypeKey,
  stringOf,
  unpostedHref,
  type CheckItem,
  type CheckState,
  type IntegrityCheck,
} from "./integrity-logic";

import {
  useIntegrityCheck,
} from "./integrity.api";

const STATE_TONE: Record<CheckState, "success" | "danger" | "warning" | "neutral"> = {
  ok: "success",
  problem: "danger",
  failed: "warning",
  disabled: "neutral",
};

const STATE_ICON: Record<CheckState, ReactNode> = {
  ok: <CircleCheck aria-hidden="true" className="size-3.5" />,
  problem: <CircleX aria-hidden="true" className="size-3.5" />,
  failed: <CircleAlert aria-hidden="true" className="size-3.5" />,
  disabled: <CircleMinus aria-hidden="true" className="size-3.5" />,
};

const linkClass = "inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:underline";

function Scroll({
  children,
}: {
  children: ReactNode;
}) {
  return <div className="overflow-x-auto rounded-input border border-border">{children}</div>;
}

function UnbalancedTable({
  items,
}: {
  items: CheckItem[];
}) {
  const { t } = useTranslation("restaurant/accounting");
  const day = useDay();

  return (
    <Scroll>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("integrity.columns.entry")}</TableHead>
            <TableHead>{t("integrity.columns.date")}</TableHead>
            <TableHead>{t("integrity.columns.totalDebit")}</TableHead>
            <TableHead>{t("integrity.columns.totalCredit")}</TableHead>
            <TableHead>{t("integrity.columns.linesDebit")}</TableHead>
            <TableHead>{t("integrity.columns.linesCredit")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item, index) => (
            <TableRow key={stringOf(item.entry_id) ?? index}>
              <TableCell><EntryLink id={stringOf(item.entry_id)} number={stringOf(item.entry_number)} /></TableCell>
              <TableCell className="whitespace-nowrap">{day(stringOf(item.entry_date))}</TableCell>
              <TableCell><Amount value={amountOf(item.total_debit)} /></TableCell>
              <TableCell><Amount value={amountOf(item.total_credit)} /></TableCell>
              <TableCell><Amount value={amountOf(item.lines_debit)} /></TableCell>
              <TableCell><Amount value={amountOf(item.lines_credit)} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Scroll>
  );
}

function UnpostedTable({
  items,
}: {
  items: CheckItem[];
}) {
  const { t } = useTranslation("restaurant/accounting");
  const day = useDay();

  return (
    <Scroll>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("integrity.columns.kind")}</TableHead>
            <TableHead>{t("integrity.columns.movementType")}</TableHead>
            <TableHead>{t("integrity.columns.date")}</TableHead>
            <TableHead>{t("integrity.columns.value")}</TableHead>
            <TableHead><span className="sr-only">{t("integrity.columns.open")}</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item, index) => {
            const kind = kindKey(item.kind);
            const type = movementTypeKey(item.movement_type);
            const href = unpostedHref(item);

            return (
              <TableRow key={stringOf(item.ref_id) ?? index}>
                <TableCell>{t(`integrity.kinds.${kind}`)}</TableCell>
                <TableCell>{type ? t(`integrity.movementTypes.${type}`) : "—"}</TableCell>
                <TableCell className="whitespace-nowrap">{day(stringOf(item.date))}</TableCell>
                <TableCell><Amount value={amountOf(item.value)} /></TableCell>
                <TableCell>
                  {href && (
                    <Link to={href} className={linkClass}>
                      {t(kind === "sales_invoice" ? "integrity.openInvoice" : "integrity.openMovements")}
                      <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
                    </Link>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Scroll>
  );
}

/*
 * Stock value vs ledger and goods in transit:
 * one item — the two sides, the difference
 * and the accounts compared.
 */
function ValueVsLedger({
  item,
  valueLabel,
}: {
  item: CheckItem;
  valueLabel: string;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const accounts = accountLabels(item.accounts);
  const difference = amountOf(item.difference) ?? differenceOf(item.stock_value, item.ledger_balance);

  return (
    <div className="space-y-3 rounded-input border border-border p-3">
      <dl className="grid gap-3 sm:grid-cols-3">
        <Fact label={valueLabel} value={<Amount value={amountOf(item.stock_value)} />} />
        <Fact label={t("integrity.columns.ledgerBalance")} value={<Amount value={amountOf(item.ledger_balance)} />} />
        <Fact label={t("integrity.columns.difference")} value={<Amount value={difference} strong />} />
      </dl>
      {accounts.length > 0 && (
        <div>
          <p className="type-caption text-fg-secondary">{t("integrity.columns.accounts")}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {accounts.map((account) => (
              <li key={account}><Badge variant="neutral"><bdi>{account}</bdi></Badge></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PartyTable({
  items,
}: {
  items: CheckItem[];
}) {
  const { t } = useTranslation("restaurant/accounting");

  return (
    <Scroll>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("integrity.columns.supplier")}</TableHead>
            <TableHead>{t("integrity.columns.documentsBalance")}</TableHead>
            <TableHead>{t("integrity.columns.ledgerBalance")}</TableHead>
            <TableHead>{t("integrity.columns.difference")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item, index) => {
            const id = stringOf(item.supplier_id);
            const name = stringOf(item.name) ?? "—";
            const code = stringOf(item.code);

            return (
              <TableRow key={id ?? index}>
                <TableCell>
                  {id ? <Link to={`/purchasing/suppliers/${id}`} className={linkClass}><bdi>{name}</bdi></Link> : <bdi>{name}</bdi>}
                  {code && <p className="type-caption text-fg-secondary"><bdi dir="ltr">{code}</bdi></p>}
                </TableCell>
                <TableCell><Amount value={amountOf(item.documents_balance)} /></TableCell>
                <TableCell><Amount value={amountOf(item.ledger_balance)} /></TableCell>
                <TableCell><Amount value={differenceOf(item.documents_balance, item.ledger_balance)} strong /></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Scroll>
  );
}

function TrialBalanceFacts({
  item,
}: {
  item: CheckItem;
}) {
  const { t } = useTranslation("restaurant/accounting");

  return (
    <dl className="grid gap-3 rounded-input border border-border p-3 sm:grid-cols-3">
      <Fact label={t("integrity.columns.totalDebit")} value={<Amount value={amountOf(item.total_debit)} />} />
      <Fact label={t("integrity.columns.totalCredit")} value={<Amount value={amountOf(item.total_credit)} />} />
      <Fact label={t("integrity.columns.difference")} value={<Amount value={amountOf(item.difference) ?? differenceOf(item.total_debit, item.total_credit)} strong />} />
    </dl>
  );
}

function CheckItems({
  check,
}: {
  check: IntegrityCheck;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const first = check.items[0];

  if (!first) return null;

  switch (check.key) {
    case "unbalanced_entries":
      return <UnbalancedTable items={check.items} />;
    case "unposted_values":
      return <UnpostedTable items={check.items} />;
    case "party_balances":
      return <PartyTable items={check.items} />;
    case "stock_value_vs_ledger":
      return <ValueVsLedger item={first} valueLabel={t("integrity.columns.stockValue")} />;
    case "goods_in_transit":
      return <ValueVsLedger item={first} valueLabel={t("integrity.columns.transitValue")} />;
    case "trial_balance":
      return <TrialBalanceFacts item={first} />;
    default:
      return null;
  }
}

function CheckCard({
  check,
}: {
  check: IntegrityCheck;
}) {
  const { t } = useTranslation("restaurant/accounting");

  return (
    <li className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h2 className="type-body font-semibold text-fg">{t(`integrity.checks.${check.key}.title`)}</h2>
          <p className="type-body-sm text-fg-secondary">{t(`integrity.checks.${check.key}.hint`)}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Badge variant={STATE_TONE[check.state]}>
            {STATE_ICON[check.state]}
            {t(`integrity.states.${check.state}`)}
          </Badge>
          {check.state !== "disabled" && (
            <span className="type-caption tabular-nums text-fg-secondary">{t("integrity.count", { count: check.count })}</span>
          )}
        </div>
      </div>

      {check.error && (
        <InfoBanner
          tone="warning"
          title={t("integrity.failed")}
          description={<bdi>{check.error}</bdi>}
        />
      )}

      {check.note && check.state !== "disabled" && (
        <p className="type-caption text-fg-secondary">
          {t("integrity.note")} <bdi>{check.note}</bdi>
        </p>
      )}

      {check.truncated && (
        <p className="type-caption font-medium text-warning">{t("integrity.firstOnly", { shown: check.items.length, count: check.count })}</p>
      )}

      <CheckItems check={check} />
    </li>
  );
}

/*
 * ==========================================
 * ACCOUNTING INTEGRITY CHECK — /accounting/integrity-check
 * ==========================================
 *
 * Contract 2026-11 §A: a read-only health
 * check of the books. An overall banner, when
 * it was checked, "Check again", then one card
 * per check (what it means, OK / problem, how
 * many, and the first 50 items). Entries open
 * the journal entry; no IDs are shown.
 */
export function IntegrityCheckPage() {
  const { t } = useTranslation("restaurant/accounting");
  const query = useIntegrityCheck();
  const report = query.data;
  const language = i18n.resolvedLanguage ?? "en";
  const checking = query.isFetching;

  return (
    <ListPageTemplate
      title={t("integrity.title")}
      description={t("integrity.description")}
      guide="accounting/integrity-check"
      primaryAction={
        <Button variant="outline" disabled={checking} onClick={() => void query.refetch()}>
          <RefreshCw aria-hidden="true" className={`size-4 ${checking ? "animate-spin motion-reduce:animate-none" : ""}`} />
          {checking ? t("integrity.checking") : t("integrity.recheck")}
        </Button>
      }
      summary={
        report ? (
          <InfoBanner
            tone={report.ok ? "success" : "danger"}
            icon={report.ok ? <ShieldCheck /> : <CircleAlert />}
            title={report.ok ? t("integrity.overall.okTitle") : t("integrity.overall.problemTitle")}
            description={
              <span className="block space-y-1">
                <span className="block">{report.ok ? t("integrity.overall.okDescription") : t("integrity.overall.problemDescription", { count: report.attention })}</span>
                {report.checkedAt && (
                  <span className="block type-caption text-fg-secondary">{t("integrity.checkedAt", { time: formatDateTime(report.checkedAt, language) })}</span>
                )}
              </span>
            }
          />
        ) : undefined
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={(report?.checks.length ?? 0) === 0}
      empty={{ icon: <ShieldCheck aria-hidden="true" className="size-6" />, title: t("integrity.empty") }}
    >
      <ul className="divide-y divide-table-divider">
        {(report?.checks ?? []).map((check) => <CheckCard key={check.key} check={check} />)}
      </ul>
    </ListPageTemplate>
  );
}
