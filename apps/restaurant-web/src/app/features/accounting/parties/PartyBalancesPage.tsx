import {
  Contact,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  SegmentedControl,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  Amount,
} from "../components/accounting-ui";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  AGING_BUCKETS,
  isPartyKind,
  PARTY_KINDS,
  usePartyBalances,
  type PartyKind,
} from "./parties.api";

/*
 * ==========================================
 * PARTY BALANCES & AGING — /accounting/parties
 * ==========================================
 *
 * GET /accounting/parties/:type/balances
 * (acc.general-ledger.view, §9) on the book
 * on screen.
 *
 *  (Suppliers | Delivery companies)   As of [date]  ☑ Open only
 *  Party        Balance   0–30   31–60   61–90   90+   Unapplied
 *  Fresh Veg.   800.000   180    320     300      —     —
 *  Totals       …
 *
 * Suppliers: what we owe (credit side);
 * delivery companies: what they owe us
 * (debit). A name opens its statement.
 */
export function PartyBalancesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const list =
    useListUrlState(["type", "asof", "all"]);

  const type: PartyKind =
    isPartyKind(list.filters.type) ? list.filters.type : "supplier";

  const {
    books,
    book,
    bookId,
    openBooks,
    setBook,
  } =
    useBookParam();

  const query =
    usePartyBalances({ type, bookId, asOf: list.filters.asof, onlyOpen: list.filters.all !== "1" }, !books.isPending && Boolean(bookId));

  const needle =
    list.search.trim().toLowerCase();

  const rows =
    (query.data?.items ?? []).filter((item) => !needle || item.name.toLowerCase().includes(needle) || item.code.toLowerCase().includes(needle));

  const statementLink =
    (partyId: string) => {
      const params = new URLSearchParams();

      if (book && !book.isMother) params.set("book", book.branchId);
      if (list.filters.asof) params.set("to", list.filters.asof);

      const search = params.toString();

      return `/accounting/parties/${type}/${partyId}${search ? `?${search}` : ""}`;
    };

  return (
    <ListPageTemplate
      title={t("parties.title")}
      description={t(`parties.description.${type}`)}
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("parties.search") }}
      filters={
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <BookPicker
              id="parties-book"
              books={openBooks}
              value={book}
              onChange={setBook}
            />
            <SegmentedControl
              aria-label={t("parties.type")}
              dir={i18n.dir()}
              value={type}
              onValueChange={(value) => list.setFilter("type", value === "supplier" ? null : value)}
              options={PARTY_KINDS.map((value) => ({ value, label: t(`parties.types.${value}`) }))}
            />
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <FormField
              id="parties-asof"
              label={t("parties.asOf")}
              className="gap-1 sm:w-48"
            >
              <Input
                id="parties-asof"
                type="date"
                value={list.filters.asof ?? ""}
                onChange={(event) => list.setFilter("asof", event.target.value || null)}
              />
            </FormField>
            <label className="flex items-center gap-3 pb-2">
              <span className="type-body-sm text-fg">{t("parties.showAll")}</span>
              <Switch
                checked={list.filters.all === "1"}
                onCheckedChange={(checked) => list.setFilter("all", checked ? "1" : null)}
              />
            </label>
          </div>
        </div>
      }
      status={books.isPending || query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.search || list.filters.asof || list.filters.all)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <Contact
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("parties.empty"),
        description: t("parties.emptyHint"),
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t(`parties.types.${type}`)}</TableHead>
              <TableHead className="text-end">{t("parties.balance")}</TableHead>
              {AGING_BUCKETS.map((bucket) => (
                <TableHead
                  key={bucket}
                  className="text-end"
                >
                  {t(`parties.aging.${bucket}`)}
                </TableHead>
              ))}
              <TableHead className="text-end">{t("parties.unapplied")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((item) => (
              <TableRow key={item.partyId}>
                <TableCell>
                  <Link
                    to={statementLink(item.partyId)}
                    className="font-medium text-brand-primary underline-offset-4 hover:underline"
                  >
                    {item.name}
                  </Link>
                  <span
                    dir="ltr"
                    className="ms-2 font-mono type-caption text-fg-muted"
                  >
                    {item.code}
                  </span>
                </TableCell>
                <TableCell className="text-end">
                  <Amount
                    value={item.balance}
                    nature
                    strong
                  />
                </TableCell>
                {AGING_BUCKETS.map((bucket) => (
                  <TableCell
                    key={bucket}
                    className="text-end"
                  >
                    <Amount value={item.aging[bucket]} />
                  </TableCell>
                ))}
                <TableCell className="text-end">
                  <Amount value={item.unapplied} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          {query.data && (
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold">{t("parties.totals")}</TableCell>
                <TableCell className="text-end">
                  <Amount
                    value={query.data.totals.balance}
                    nature
                    strong
                  />
                </TableCell>
                {AGING_BUCKETS.map((bucket) => (
                  <TableCell
                    key={bucket}
                    className="text-end"
                  >
                    <Amount
                      value={query.data.totals.aging[bucket]}
                      strong
                    />
                  </TableCell>
                ))}
                <TableCell className="text-end">
                  <Amount
                    value={query.data.totals.unapplied}
                    strong
                  />
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
    </ListPageTemplate>
  );
}
