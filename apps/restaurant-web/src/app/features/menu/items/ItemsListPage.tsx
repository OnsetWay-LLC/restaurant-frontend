import {
  ImageOff,
  Plus,
  UtensilsCrossed,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  formatMenuPrice,
  mediaUrl,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  apiMediaBase,
} from "../../../lib/media-base";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  flattenCategories,
  useCategories,
} from "../categories/categories";

import {
  MNU,
  pickName,
  useMenuSettings,
} from "../menu-common";

import {
  BarcodeLookup,
} from "../BarcodeLookup";

import {
  ITEM_STATUSES,
  STATUS_TONE,
  useItems,
} from "./items";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * MENU ITEMS — /menu/items
 * ==========================================
 */
export function ItemsListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const navigate =
    useNavigate();

  const canCreate =
    useCan(MNU.itemCreate);

  const list =
    useListUrlState(["status", "category"]);

  const query =
    useItems({ search: list.search || undefined, status: list.filters.status, category_id: list.filters.category, page: list.page, limit: PAGE_SIZE });

  const categories =
    useCategories();

  const settings =
    useMenuSettings();

  const rows =
    query.data?.items ?? [];

  const currency =
    settings.data?.base_currency ?? "";

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <ListPageTemplate
      title={t("items.title")}
      description={t("items.description")}
      primaryAction={
        canCreate ? (
          <Button onClick={() => navigate("/menu/items/new")}>
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("items.add")}
          </Button>
        ) : undefined
      }
      summary={<BarcodeLookup />}
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("items.search") }}
      filters={
        <>
          <Select
            aria-label={t("items.status")}
            dir={i18n.dir()}
            value={list.filters.status ?? "all"}
            onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
            options={[{ value: "all", label: t("items.allStatuses") }, ...[...ITEM_STATUSES, "archived"].map((status) => ({ value: status, label: t(`items.statuses.${status}`) }))]}
          />
          <Select
            aria-label={t("items.category")}
            dir={i18n.dir()}
            value={list.filters.category ?? "all"}
            onValueChange={(value) => list.setFilter("category", value === "all" ? null : value)}
            options={[{ value: "all", label: t("items.allCategories") }, ...flattenCategories(categories.data ?? []).map((row) => ({ value: row.id, label: pickName(row, language) }))]}
          />
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.search || list.filters.status || list.filters.category)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <UtensilsCrossed
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("items.empty"),
        description: t("items.emptyHint"),
      }}
      pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("shared.name")}</TableHead>
              <TableHead>{t("items.category")}</TableHead>
              <TableHead>{t("items.price")}</TableHead>
              <TableHead>{t("items.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <span className="flex items-center gap-2">
                    {item.image_url ? (
                      <img
                        alt=""
                        src={mediaUrl(item.image_url, apiMediaBase()) ?? undefined}
                        className="size-10 shrink-0 rounded-control object-cover"
                      />
                    ) : (
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-muted text-fg-muted">
                        <ImageOff
                          aria-hidden="true"
                          className="size-4"
                        />
                      </span>
                    )}
                    <Link
                      to={`/menu/items/${item.id}`}
                      className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
                    >
                      <bdi>{pickName(item, language)}</bdi>
                    </Link>
                  </span>
                </TableCell>
                <TableCell><bdi>{item.category_name}</bdi></TableCell>
                <TableCell>
                  {item.is_open_price
                    ? t("items.openRange", { min: formatMenuPrice(item.min_amount, currency, language), max: formatMenuPrice(item.max_amount, currency, language) })
                    : formatMenuPrice(item.base_price, currency, language)}
                </TableCell>
                <TableCell><Badge variant={STATUS_TONE[item.status]}>{t(`items.statuses.${item.status}`)}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
