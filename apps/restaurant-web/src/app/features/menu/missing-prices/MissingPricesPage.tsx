import {
  Coins,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Select,
  Table,
  TableBody,
  TableCell,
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
  pickName,
} from "../menu-common";

import {
  missingLines,
  otherCurrencies,
  useMissingPrices,
} from "./missing-prices";

/*
 * ==========================================
 * MISSING PRICES — /menu/missing-prices
 * ==========================================
 *
 * Items and combos a branch can't sell because
 * they have no price in its currency. Each row
 * opens the prices tab where it's added.
 */
export function MissingPricesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const list =
    useListUrlState(["currency"]);

  const query =
    useMissingPrices();

  const reply =
    query.data;

  const currencies =
    reply ? otherCurrencies(reply) : [];

  const lines =
    reply ? missingLines(reply, { currency: list.filters.currency ?? null, search: list.search, name: (row) => pickName(row, language) }) : [];

  return (
    <ListPageTemplate
      title={t("missingPrices.title")}
      description={reply ? t("missingPrices.description", { currency: reply.base_currency }) : undefined}
      total={reply ? lines.length : undefined}
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("missingPrices.search") }}
      filters={
        currencies.length > 1 ? (
          <Select
            aria-label={t("missingPrices.currency")}
            dir={i18n.dir()}
            value={list.filters.currency ?? "all"}
            onValueChange={(value) => list.setFilter("currency", value === "all" ? null : value)}
            options={[{ value: "all", label: t("missingPrices.allCurrencies") }, ...currencies.map((code) => ({ value: code, label: code }))]}
          />
        ) : undefined
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.search || list.filters.currency)}
      onClearFilters={list.clearAll}
      isEmpty={lines.length === 0}
      empty={{
        icon: (
          <Coins
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("missingPrices.empty"),
        description: t("missingPrices.emptyHint"),
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("shared.name")}</TableHead>
              <TableHead>{t("missingPrices.kind")}</TableHead>
              <TableHead>{t("missingPrices.missingIn")}</TableHead>
              <TableHead>{t("shared.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={`${line.kind}-${line.id}`}>
                <TableCell>
                  <bdi className="font-semibold text-fg">{line.name}</bdi>
                </TableCell>
                <TableCell>
                  <Badge variant="neutral">{t(`missingPrices.kinds.${line.kind}`)}</Badge>
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap gap-1">
                    {line.missing.map((code) => (
                      <Badge
                        key={code}
                        variant="warning"
                      >
                        <bdi dir="ltr">{code}</bdi>
                      </Badge>
                    ))}
                  </span>
                </TableCell>
                <TableCell>
                  <Link
                    to={line.link}
                    className="whitespace-nowrap type-body-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:underline"
                  >
                    {t("missingPrices.addPrices")}
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
