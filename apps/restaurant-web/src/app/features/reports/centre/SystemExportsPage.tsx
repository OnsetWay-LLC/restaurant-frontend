import {
  useMemo,
  useState,
} from "react";

import {
  FileSpreadsheet,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
} from "@onsetway/ui";

import {
  enumChoices,
  groupByModule,
  isFileFormat,
  localText,
  type ExportCatalogItem,
  type ExportFilter,
} from "./centre-logic";

import {
  fetchFile,
  useExportCatalog,
} from "./centre.api";

import {
  BranchSelect,
  DownloadBar,
} from "./centre-ui";

/*
 * ==========================================
 * EXCEL / CSV EXPORTS — /reports/exports (SYS §1)
 * ==========================================
 *
 * Built from GET /exports (only what the user
 * may use). Each list opens its filters and
 * downloads xlsx or csv; a partial file
 * (X-Export-Truncated) is flagged.
 */
function FilterField({ filter, value, onChange }: { filter: ExportFilter; value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation("restaurant/reports");
  const id = `exp-${filter.name}`;
  const label = t(`centre.params.${filter.name}`, { defaultValue: filter.name });
  const choices = enumChoices(filter);

  if (filter.name === "branch_id") return <BranchSelect id={id} label={label} value={value} onChange={onChange} />;

  if (choices.length || filter.type === "boolean") {
    return (
      <FormField id={id} label={label} required={filter.required}>
        <Select
          aria-label={label}
          dir={i18n.dir()}
          value={value || "any"}
          onValueChange={(next) => onChange(next === "any" ? "" : next)}
          options={[{ value: "any", label: t("centre.params.any") }, ...(choices.length ? choices : ["true", "false"]).map((choice) => ({ value: choice, label: t(`centre.values.${choice}`, { defaultValue: choice }) }))]}
        />
      </FormField>
    );
  }

  const date = filter.type === "date" || ["from", "to", "due_from", "due_to", "business_date", "as_of"].includes(filter.name);
  const number = filter.type === "number" || filter.type === "integer" || filter.name === "year";

  return (
    <FormField id={id} label={label} required={filter.required}>
      <Input id={id} type={date ? "date" : number ? "number" : "text"} dir={date || number ? "ltr" : undefined} value={value} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

function ExportSheet({ item, onClose }: { item: ExportCatalogItem; onClose: () => void }) {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  // id filters (supplier_id, item_id…) can't be typed by a person
  const filters = (item.filters ?? []).filter((filter) => filter.required || filter.name === "branch_id" || !filter.name.endsWith("_id"));
  const [values, setValues] = useState<Record<string, string>>({});
  const missing = filters.some((filter) => filter.required && !values[filter.name]);
  const formats = (item.formats?.length ? item.formats : ["xlsx", "csv"]).filter(isFileFormat);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent title={localText(item.title, item.title_ar, language)} description={t("exports.sheetHint")} closeLabel={t("centre.close")} size="md">
        <SheetBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {filters.map((filter) => (
              <FilterField key={filter.name} filter={filter} value={values[filter.name] ?? ""} onChange={(value) => setValues((current) => ({ ...current, [filter.name]: value }))} />
            ))}
          </div>
          {missing && <p className="type-caption text-fg-secondary">{t("exports.requiredHint")}</p>}
          <DownloadBar
            formats={formats}
            disabled={missing}
            onDownload={(format) => fetchFile("get", `/exports/${encodeURIComponent(item.key)}`, { ...values, format, lang: language.startsWith("ar") ? "ar" : "en" }, `${item.key}.${format}`)}
          />
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

export function SystemExportsPage() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const catalog = useExportCatalog();
  const [open, setOpen] = useState<ExportCatalogItem | null>(null);
  const groups = useMemo(() => groupByModule(catalog.data ?? []), [catalog.data]);

  return (
    <section className="space-y-5">
      <PageHeader title={t("exports.title")} description={t("exports.description")} />
      {catalog.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : catalog.isError ? (
        <QueryErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState icon={<FileSpreadsheet aria-hidden="true" className="size-6" />} title={t("exports.empty")} />
      ) : (
        groups.map(([module, items]) => (
          <section key={module} className="space-y-3">
            <h2 className="type-body font-semibold text-fg">{t(`centre.modules.${module}`, { defaultValue: module })}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <li key={item.key}>
                  <button type="button" onClick={() => setOpen(item)} className="flex w-full items-center gap-3 rounded-card border border-border bg-surface p-4 text-start transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <FileSpreadsheet aria-hidden="true" className="size-5 text-fg-secondary" />
                    <span className="type-body-sm font-semibold text-fg">{localText(item.title, item.title_ar, language)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {open && <ExportSheet item={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
