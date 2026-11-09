import {
  useState,
} from "react";

import {
  Tags,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pickName,
} from "../menu/menu-common";

import {
  useItems,
} from "../menu/items/items";

import {
  useSetRevenueClass,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  pageCount,
} from "./pos-logic";

type RevenueClass = "food" | "beverage";

/*
 * ==========================================
 * REVENUE CLASS — /pos/revenue-classes (§6.2)
 * ==========================================
 *
 * Food or beverage per menu item, for the sales
 * accounts. Items not set count as food. The
 * server has no read of the current class, so
 * the page shows what the item reply carries, or
 * what was just saved here.
 */
export function RevenueClassesPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = usePosErrorToast();
  const save = useSetRevenueClass();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const items = useItems({ search: search || undefined, page, limit: 50 });
  const [saved, setSaved] = useState<Record<string, RevenueClass>>({});
  const rows = items.data?.items ?? [];

  return (
    <ListPageTemplate
      title={t("revenue.title")}
      description={t("revenue.description")}
      total={items.data?.total}
      search={{ value: search, onChange: (value) => { setSearch(value); setPage(1); }, placeholder: t("revenue.search") }}
      status={items.isPending ? "loading" : items.isError ? "error" : "ready"}
      error={items.error}
      onRetry={() => void items.refetch()}
      isFiltered={Boolean(search)}
      onClearFilters={() => setSearch("")}
      isEmpty={rows.length === 0}
      empty={{ icon: <Tags aria-hidden="true" className="size-6" />, title: t("revenue.empty") }}
      pagination={{ page, pageCount: pageCount(items.data?.total ?? 0, 50), onPageChange: setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("revenue.item")}</TableHead>
              <TableHead>{t("revenue.category")}</TableHead>
              <TableHead>{t("revenue.class")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((item) => {
              const current = saved[item.id] ?? ((item as { revenue_class?: RevenueClass | null }).revenue_class || undefined);

              return (
                <TableRow key={item.id}>
                  <TableCell><bdi className="font-semibold text-fg">{pickName(item, language)}</bdi></TableCell>
                  <TableCell><bdi>{item.category_name ?? "—"}</bdi></TableCell>
                  <TableCell>
                    <div className="w-40">
                      <Select
                        aria-label={t("revenue.classFor", { name: pickName(item, language) })}
                        dir={i18n.dir()}
                        value={current}
                        placeholder={t("revenue.notSet")}
                        disabled={save.isPending}
                        onValueChange={(value) => {
                          const revenueClass = value as RevenueClass;

                          void save
                            .mutateAsync({ itemId: item.id, revenueClass })
                            .then(() => {
                              setSaved((map) => ({ ...map, [item.id]: revenueClass }));
                              toast.success(t("revenue.saved"));
                            })
                            .catch(showError);
                        }}
                        options={[{ value: "food", label: t("revenue.classes.food") }, { value: "beverage", label: t("revenue.classes.beverage") }]}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
