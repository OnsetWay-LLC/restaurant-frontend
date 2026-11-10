import {
  useMemo,
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Input,
  PageHeader,
  Select,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@onsetway/ui";

import {
  localText,
  normalizeTable,
  offeredFormats,
  type FileFormat,
} from "./centre-logic";

import {
  fetchFile,
  useHubJson,
  useOutputSettings,
  useSalesHubList,
} from "./centre.api";

import {
  BranchSelect,
  DateInput,
  DownloadBar,
  Panel,
  ReportTableView,
} from "./centre-ui";

import {
  INVENTORY_HUB,
  SALES_FILTERS,
  inventoryOutputCode,
  inventoryProblems,
  salesParams,
  type InventorySlug,
  type InventorySpec,
} from "./operations-logic";

/*
 * ==========================================
 * SALES & STOCK REPORTS — /reports/operations
 * (R2 §4 receivables hub, T1 §3 inventory hub)
 * ==========================================
 *
 * Pick a report, set its filters, see the table
 * and download it in any enabled format.
 */
type Source = "sales" | "inventory";

function SalesTab() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const list = useSalesHubList();
  const settings = useOutputSettings();
  const [slug, setSlug] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const reports = list.data ?? [];
  const current = slug || reports[0]?.slug || "";
  const params = salesParams(current, values);
  const query = useHubJson<unknown>(`/sales/report-hub/${encodeURIComponent(current)}`, params, Boolean(current));
  const table = useMemo(() => (query.data ? normalizeTable(query.data, language) : null), [query.data, language]);
  const fields = SALES_FILTERS[current] ?? [];
  const set = (name: string, value: string) => setValues((old) => ({ ...old, [name]: value }));

  if (list.isPending) return <Skeleton className="h-48 w-full" />;
  if (list.isError) return <QueryErrorState error={list.error} onRetry={() => void list.refetch()} />;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-1">
          <p className="type-caption text-fg-secondary">{t("operations.report")}</p>
          <Select
            aria-label={t("operations.report")}
            dir={i18n.dir()}
            value={current}
            onValueChange={(value) => {
              setSlug(value);
              setValues({});
            }}
            options={reports.map((report) => ({ value: report.slug, label: localText(report.title, report.title_ar, language) || t(`operations.sales.${report.slug}`, { defaultValue: report.slug }) }))}
          />
        </div>
        {fields.includes("date_from") && <DateInput id="sal-from" label={t("common.from")} value={values.date_from ?? ""} onChange={(value) => set("date_from", value)} />}
        {fields.includes("date_to") && <DateInput id="sal-to" label={t("common.to")} value={values.date_to ?? ""} onChange={(value) => set("date_to", value)} />}
        {fields.includes("branch_id") && <BranchSelect id="sal-branch" label={t("common.branch")} value={values.branch_id ?? ""} onChange={(value) => set("branch_id", value)} />}
        {fields.includes("min_days") && (
          <div className="space-y-1">
            <p className="type-caption text-fg-secondary">{t("operations.minDays")}</p>
            <Input type="number" dir="ltr" min={1} aria-label={t("operations.minDays")} value={values.min_days ?? ""} onChange={(event) => set("min_days", event.target.value)} />
          </div>
        )}
        {fields.includes("min_days_overdue") && (
          <div className="space-y-1">
            <p className="type-caption text-fg-secondary">{t("operations.minDaysOverdue")}</p>
            <Input type="number" dir="ltr" min={0} aria-label={t("operations.minDaysOverdue")} value={values.min_days_overdue ?? ""} onChange={(event) => set("min_days_overdue", event.target.value)} />
          </div>
        )}
      </div>
      <Panel
        title={table?.title || t("operations.result")}
        aside={
          <DownloadBar
            formats={offeredFormats(null, settings.data?.enabled_formats)}
            disabled={!current}
            onDownload={(format: FileFormat) => fetchFile("get", `/sales/report-hub/${encodeURIComponent(current)}/export`, { ...params, format, lang: language.startsWith("ar") ? "ar" : "en" }, `${current}.${format}`)}
          />
        }
      >
        {query.isPending ? <Skeleton className="h-40 w-full" /> : query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : table ? <ReportTableView table={table} /> : null}
      </Panel>
    </div>
  );
}

function InventoryTab() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const settings = useOutputSettings();
  const [slug, setSlug] = useState<InventorySlug>("stock-balances");
  const [values, setValues] = useState<Record<string, string>>({});
  const spec: InventorySpec = INVENTORY_HUB[slug];
  const problems = inventoryProblems(slug, values);
  const params = useMemo(() => {
    const out: Record<string, string | boolean> = {};

    for (const field of spec.fields) {
      const value = values[field];

      if (value) out[field] = field === "hide_zero" ? value === "true" : value;
    }

    return out;
  }, [spec.fields, values]);
  const query = useHubJson<unknown>(`/inventory/report-hub/${slug}`, params, problems.length === 0);
  const table = useMemo(() => (query.data ? normalizeTable(query.data, language) : null), [query.data, language]);
  const set = (name: string, value: string) => setValues((old) => ({ ...old, [name]: value }));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-1">
          <p className="type-caption text-fg-secondary">{t("operations.report")}</p>
          <Select
            aria-label={t("operations.report")}
            dir={i18n.dir()}
            value={slug}
            onValueChange={(value) => {
              setSlug(value as InventorySlug);
              setValues({});
            }}
            options={(Object.keys(INVENTORY_HUB) as InventorySlug[]).map((value) => ({ value, label: t(`operations.inventory.${value}`) }))}
          />
        </div>
        {spec.fields.includes("as_of") && <DateInput id="inv-asof" label={t("operations.asOf")} value={values.as_of ?? ""} onChange={(value) => set("as_of", value)} />}
        {spec.fields.includes("from") && <DateInput id="inv-from" label={t("common.from")} required={spec.required.includes("from")} value={values.from ?? ""} onChange={(value) => set("from", value)} />}
        {spec.fields.includes("to") && <DateInput id="inv-to" label={t("common.to")} required={spec.required.includes("to")} value={values.to ?? ""} onChange={(value) => set("to", value)} />}
        {spec.fields.includes("branch_id") && <BranchSelect id="inv-branch" label={t("common.branch")} value={values.branch_id ?? ""} onChange={(value) => set("branch_id", value)} />}
        {spec.fields.includes("days") && (
          <div className="space-y-1">
            <p className="type-caption text-fg-secondary">{t("operations.days")}</p>
            <Input type="number" dir="ltr" min={1} aria-label={t("operations.days")} placeholder={String(spec.defaultDays ?? "")} value={values.days ?? ""} onChange={(event) => set("days", event.target.value)} />
          </div>
        )}
        {spec.fields.includes("search") && (
          <div className="space-y-1">
            <p className="type-caption text-fg-secondary">{t("operations.search")}</p>
            <Input type="search" aria-label={t("operations.search")} value={values.search ?? ""} onChange={(event) => set("search", event.target.value)} />
          </div>
        )}
        {spec.fields.includes("status") && (
          <div className="space-y-1">
            <p className="type-caption text-fg-secondary">{t("operations.status")}</p>
            <Select
              aria-label={t("operations.status")}
              dir={i18n.dir()}
              value={values.status || "any"}
              onValueChange={(value) => set("status", value === "any" ? "" : value)}
              options={[{ value: "any", label: t("centre.params.any") }, ...["blocked", "expired"].map((value) => ({ value, label: t(`operations.batchStatuses.${value}`) }))]}
            />
          </div>
        )}
      </div>
      <Panel
        title={table?.title || t(`operations.inventory.${slug}`)}
        aside={
          <DownloadBar
            formats={offeredFormats(null, settings.data?.enabled_formats)}
            disabled={problems.length > 0}
            onDownload={(format: FileFormat) =>
              fetchFile("post", `/reports/output/report/${inventoryOutputCode(slug)}`, { format, lang: language.startsWith("ar") ? "ar" : "en" }, `${slug}.${format}`, { params, lang: language.startsWith("ar") ? "ar" : "en" })}
          />
        }
      >
        {problems.length > 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("operations.fillRequired")}</p>
        ) : query.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : query.isError ? (
          <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : table ? (
          <ReportTableView table={table} />
        ) : null}
      </Panel>
    </div>
  );
}

export function OperationsReportsPage() {
  const { t } = useTranslation("restaurant/reports");
  const canSales = useCan("report.print");
  const canBalances = useCan("inv.balance.view");
  const canMovements = useCan("inv.movement.view");
  const canStock = canBalances || canMovements;
  const [source, setSource] = useState<Source>(canSales ? "sales" : "inventory");
  const tabs = ([canSales ? "sales" : null, canStock ? "inventory" : null].filter(Boolean) as Source[]);
  const active = tabs.includes(source) ? source : (tabs[0] ?? "sales");

  return (
    <section className="space-y-5">
      <PageHeader title={t("operations.title")} description={t("operations.description")} />
      {tabs.length > 1 && (
        <Tabs dir={i18n.dir()} value={active} onValueChange={(value) => setSource(value as Source)}>
          <TabsList aria-label={t("operations.title")}>
            {tabs.map((key) => <TabsTrigger key={key} value={key}>{t(`operations.tabs.${key}`)}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      {active === "sales" ? <SalesTab /> : <InventoryTab />}
    </section>
  );
}
