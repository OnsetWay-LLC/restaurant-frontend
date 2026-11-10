import {
  CalendarHeart,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDate,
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
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useUpcomingOccasions,
} from "./crm-common";

import {
  OCCASION_TYPES,
} from "./crm-logic";

const DAY_CHOICES = [7, 14, 30, 60, 90] as const;

/*
 * ==========================================
 * UPCOMING OCCASIONS — /crm/occasions (C2 §7)
 * ==========================================
 *
 * Birthdays and anniversaries in the next days,
 * in the restaurant's time. Shown only: sending
 * messages belongs to marketing (not built).
 */
export function UpcomingOccasionsPage() {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const list = useListUrlState(["days", "type"]);
  const days = DAY_CHOICES.find((value) => String(value) === list.filters.days) ?? 7;
  const query = useUpcomingOccasions({ days, occasion_type: list.filters.type });
  const rows = [...(query.data?.items ?? [])].sort((a, b) => a.days_until - b.days_until);

  return (
    <ListPageTemplate
      title={t("upcoming.title")}
      description={t("upcoming.description")}
      total={query.data ? rows.length : undefined}
      filters={
        <>
          <Select
            aria-label={t("upcoming.within")}
            dir={i18n.dir()}
            value={String(days)}
            onValueChange={(value) => list.setFilter("days", value === "7" ? null : value)}
            options={DAY_CHOICES.map((value) => ({ value: String(value), label: t("upcoming.nextDays", { count: value }) }))}
          />
          <Select
            aria-label={t("occasions.type")}
            dir={i18n.dir()}
            value={list.filters.type ?? "all"}
            onValueChange={(value) => list.setFilter("type", value === "all" ? null : value)}
            options={[{ value: "all", label: t("upcoming.allTypes") }, ...OCCASION_TYPES.map((type) => ({ value: type, label: t(`occasionTypes.${type}`) }))]}
          />
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.filters.type)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: <CalendarHeart aria-hidden="true" className="size-6" />,
        title: t("upcoming.empty"),
        description: t("upcoming.emptyHint", { count: days }),
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("customer.name")}</TableHead>
              <TableHead>{t("upcoming.occasion")}</TableHead>
              <TableHead>{t("upcoming.date")}</TableHead>
              <TableHead>{t("upcoming.when")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id ?? `${row.customer_id}-${row.next_date}-${row.label ?? ""}`}>
                <TableCell>
                  <Link to={`/crm/customers/${row.customer_id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                    <bdi>{row.customer_name}</bdi>
                  </Link>
                </TableCell>
                <TableCell>
                  {row.label || (row.occasion_type ? t(`occasionTypes.${row.occasion_type}`) : "—")}
                  {row.label && row.occasion_type && <span className="block type-caption text-fg-secondary">{t(`occasionTypes.${row.occasion_type}`)}</span>}
                </TableCell>
                <TableCell><bdi>{formatDate(`${row.next_date}T12:00:00`, language)}</bdi></TableCell>
                <TableCell>
                  <Badge variant={row.days_until === 0 ? "success" : row.days_until <= 2 ? "warning" : "neutral"}>
                    {row.days_until === 0 ? t("upcoming.today") : row.days_until === 1 ? t("upcoming.tomorrow") : t("upcoming.inDays", { count: row.days_until })}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
