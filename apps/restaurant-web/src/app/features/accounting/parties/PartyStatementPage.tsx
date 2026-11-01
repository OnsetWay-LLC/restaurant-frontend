import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  FileText,
  Flag,
  Scale,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Skeleton,
  StatTile,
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
  useBookParam,
} from "../components/use-book-param";

import {
  isPartyKind,
  usePartyStatement,
} from "./parties.api";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

/*
 * ==========================================
 * PARTY STATEMENT — /accounting/parties/:type/:partyId
 * ==========================================
 *
 * GET …/:type/:partyId/statement?book&from&to
 * (§9): opening, every movement with its
 * running balance (on the natural side), the
 * totals and the closing balance. Each line
 * opens its entry.
 */
export function PartyStatementPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const params =
    useParams();

  const type =
    isPartyKind(params.partyType) ? params.partyType : "supplier";

  const list =
    useListUrlState(["from", "to"]);

  const {
    books,
    book,
    bookId,
  } =
    useBookParam();

  const canEntries =
    useCan(ACC.entryView);

  const query =
    usePartyStatement({ type, partyId: params.partyId ?? "", bookId, from: list.filters.from, to: list.filters.to }, !books.isPending && Boolean(params.partyId));

  const locale =
    i18n.resolvedLanguage ?? "en";

  const data =
    query.data;

  const back =
    `/accounting/parties${type === "supplier" ? "" : `?type=${type}`}${book && !book.isMother ? `${type === "supplier" ? "?" : "&"}book=${book.branchId}` : ""}`;

  return (
    <section className="space-y-5">
      <Link
        to={back}
        className={buttonVariants({ size: "sm", variant: "ghost" })}
      >
        <ArrowRight
          aria-hidden="true"
          className="size-4 ltr:rotate-180"
        />
        {t("parties.back")}
      </Link>

      <PageHeader
        title={data ? t("parties.statementTitle", { name: data.partyName }) : t("parties.statement")}
        description={
          data?.account
            ? t("parties.statementAccount", { account: `${data.account.code} · ${data.account.name}`, book: book?.branchName ?? "" })
            : undefined
        }
      />

      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:max-w-xl">
        <FormField
          id="statement-from"
          label={t("reports.from")}
          className="gap-1"
        >
          <Input
            id="statement-from"
            type="date"
            value={list.filters.from ?? ""}
            onChange={(event) => list.setFilter("from", event.target.value || null)}
          />
        </FormField>
        <FormField
          id="statement-to"
          label={t("reports.to")}
          className="gap-1"
        >
          <Input
            id="statement-to"
            type="date"
            value={list.filters.to ?? ""}
            onChange={(event) => list.setFilter("to", event.target.value || null)}
          />
        </FormField>
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 rounded-card" />
      ) : query.isError || !data ? (
        <AccountingLoadError
  error={query.error}
  onRetry={() => {
              void query.refetch();
            }}
/>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              icon={<Flag aria-hidden="true" />}
              label={t("parties.opening")}
              value={<Amount value={data.openingBalance} nature />}
            />
            <StatTile
              icon={<ArrowDownToLine aria-hidden="true" />}
              label={t("parties.totalDebit")}
              value={<Amount value={data.totalDebit} />}
            />
            <StatTile
              icon={<ArrowUpFromLine aria-hidden="true" />}
              label={t("parties.totalCredit")}
              value={<Amount value={data.totalCredit} />}
            />
            <StatTile
              icon={<Scale aria-hidden="true" />}
              label={`${t("parties.closing")} · ${t(`parties.natural.${type}`)}`}
              value={<Amount value={data.closingBalance} nature strong />}
            />
          </div>

          {data.lines.length === 0 ? (
            <div className="rounded-card border border-border bg-surface py-10">
              <EmptyState
                icon={
                  <FileText
                    aria-hidden="true"
                    className="size-6"
                  />
                }
                title={t("parties.noMovements")}
              />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-card border border-border bg-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("parties.date")}</TableHead>
                    <TableHead>{t("parties.entry")}</TableHead>
                    <TableHead>{t("parties.descriptionCol")}</TableHead>
                    <TableHead className="text-end">{t("parties.debit")}</TableHead>
                    <TableHead className="text-end">{t("parties.credit")}</TableHead>
                    <TableHead className="text-end">{t("parties.balance")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.lines.map((line) => (
                    <TableRow key={`${line.entryId}-${line.balance}`}>
                      <TableCell>{formatDay(line.date, locale)}</TableCell>
                      <TableCell>
                        {canEntries ? (
                          <Link
                            to={`/accounting/journal-entries/${line.entryId}`}
                            className="font-mono text-brand-primary underline-offset-4 hover:underline"
                            dir="ltr"
                          >
                            {line.entryNumber}
                          </Link>
                        ) : (
                          <span
                            className="font-mono"
                            dir="ltr"
                          >
                            {line.entryNumber}
                          </span>
                        )}
                        <span className="ms-2 type-caption text-fg-muted">{t(`entries.type.${line.type}`, { defaultValue: line.type })}</span>
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{line.description ?? "—"}</TableCell>
                      <TableCell className="text-end">
                        <Amount value={line.debit} />
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={line.credit} />
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount
                          value={line.balance}
                          nature
                          strong
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
