import {
  BadgePercent,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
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
  useHeadOfficeCan,
} from "../../lib/use-head-office-can";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  PRM,
  usePromotions,
} from "./promotions-common";

import {
  language,
} from "./promotions-hooks";

import {
  PROMO_STATUSES,
  PROMO_TYPES,
  promoName,
} from "./promotions.logic";

import {
  StatusBadge,
} from "./promotions-ui";

const PAGE_SIZE = 25;

/*
 * ==========================================
 * PROMOTIONS — /promotions (PRM §1–§2)
 * ==========================================
 *
 * Every promotion with its state. New ones are
 * made at the head office (promotion.create).
 */
export function PromotionsListPage() {
  const { t } = useTranslation("restaurant/promotions");
  const navigate = useNavigate();
  const canCreate = useHeadOfficeCan(PRM.create);
  const list = useListUrlState(["status", "type", "current"]);
  const query = usePromotions({
    q: list.search.trim() || undefined,
    status: list.filters.status ?? undefined,
    type: list.filters.type ?? undefined,
    current_only: list.filters.current === "1" ? true : undefined,
    page: list.page,
    limit: PAGE_SIZE,
  });
  const rows = query.data?.items ?? [];
  const lang = language();
  const pages = pageCount(query.data?.total ?? 0, PAGE_SIZE);
  const period = (from: string | null, to: string | null) => {
    if (!from && !to) return t("list.always");
    if (from && to) return t("list.period", { from: formatDate(from, lang), to: formatDate(to, lang) });

    return from ? t("list.from", { date: formatDate(from, lang) }) : t("list.until", { date: formatDate(to ?? "", lang) });
  };

  return (
    <ListPageTemplate
      title={t("list.title")}
      description={t("list.description")}
      total={query.data?.total}
      primaryAction={
        canCreate ? (
          <Button onClick={() => navigate("/promotions/new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("list.add")}
          </Button>
        ) : undefined
      }
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("list.search") }}
      filters={
        <>
          <Select
            aria-label={t("list.status")}
            dir={i18n.dir()}
            value={list.filters.status ?? "all"}
            onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
            options={[{ value: "all", label: t("list.allStatuses") }, ...PROMO_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) }))]}
          />
          <Select
            aria-label={t("list.type")}
            dir={i18n.dir()}
            value={list.filters.type ?? "all"}
            onValueChange={(value) => list.setFilter("type", value === "all" ? null : value)}
            options={[{ value: "all", label: t("list.allTypes") }, ...PROMO_TYPES.map((type) => ({ value: type, label: t(`types.${type}`) }))]}
          />
          <Select
            aria-label={t("list.currentOnly")}
            dir={i18n.dir()}
            value={list.filters.current === "1" ? "1" : "all"}
            onValueChange={(value) => list.setFilter("current", value === "1" ? "1" : null)}
            options={[{ value: "all", label: t("list.allVersions") }, { value: "1", label: t("list.currentOnly") }]}
          />
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.search || list.filters.status || list.filters.type || list.filters.current)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: <BadgePercent aria-hidden="true" className="size-6" />,
        title: t("list.empty"),
        description: t("list.emptyHint"),
      }}
      pagination={{ page: Math.min(list.page, pages), pageCount: pages, onPageChange: list.setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("list.name")}</TableHead>
              <TableHead>{t("list.type")}</TableHead>
              <TableHead>{t("list.when")}</TableHead>
              <TableHead className="text-end">{t("list.version")}</TableHead>
              <TableHead>{t("list.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link to={`/promotions/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                    <bdi>{promoName(row, lang)}</bdi>
                  </Link>
                  {row.requires_coupon && <span className="block type-caption text-fg-secondary">{t("list.needsCoupon")}</span>}
                </TableCell>
                <TableCell>{t(`types.${row.promo_type}`, { defaultValue: row.promo_type })}</TableCell>
                <TableCell className="whitespace-nowrap">{period(row.valid_from, row.valid_to)}</TableCell>
                <TableCell className="text-end tabular-nums">{row.version_no ? t("list.versionNo", { no: row.version_no }) : "—"}</TableCell>
                <TableCell>
                  <StatusBadge status={row.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
