import {
  useMemo,
  useState,
} from "react";

import {
  Search,
  Sparkles,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  flattenCategories,
  useCategories,
} from "../menu/categories/categories";

import {
  useItems,
} from "../menu/items/items";

import {
  pickName,
} from "../menu/menu-common";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  SEO_DESCRIPTION_MAX,
  SEO_LOCALES,
  SEO_SLUG_MAX,
  SEO_TITLE_MAX,
  SEO_TYPES,
  hasSeo,
  sameSeo,
  seoProblems,
  seoValues,
  slugify,
  useDeleteSeo,
  usePublicSeo,
  useSaveSeo,
  type SeoLocale,
  type SeoMap,
  type SeoType,
  type SeoValues,
} from "./seo-common";

/*
 * The fields for one record in one language.
 * Keyed by record + language, so switching
 * starts from that pair's saved values.
 */
function SeoForm({
  type,
  entityId,
  locale,
  map,
  suggestedName,
}: {
  type: SeoType;
  entityId: string;
  locale: SeoLocale;
  map: SeoMap;
  suggestedName: string;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSaveSeo();
  const remove = useDeleteSeo();
  const saved = useMemo(() => seoValues(map, entityId, locale), [map, entityId, locale]);
  const [values, setValues] = useState<SeoValues>(saved);
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const problems = seoProblems(values);
  const dirty = !sameSeo(values, saved);
  const exists = hasSeo(map, entityId, locale);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const set = (patch: Partial<SeoValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const counter = (length: number, max: number) => t("seo.counter", { length, max });

  return (
    <div className="space-y-4">
      <FormField id="seo-title" label={t("seo.titleField")} description={counter(values.title.trim().length, SEO_TITLE_MAX)} error={error("title")}>
        <Input id="seo-title" dir={dir} lang={locale} maxLength={SEO_TITLE_MAX + 20} value={values.title} onChange={(event) => set({ title: event.target.value })} />
      </FormField>
      <FormField id="seo-description" label={t("seo.descriptionField")} description={counter(values.description.trim().length, SEO_DESCRIPTION_MAX)} error={error("description")}>
        <Textarea id="seo-description" dir={dir} lang={locale} rows={3} maxLength={SEO_DESCRIPTION_MAX + 40} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>
      <FormField id="seo-slug" label={t("seo.slug")} description={t("seo.slugHint")} error={error("slug")}>
        <div className="flex flex-wrap gap-2">
          <Input id="seo-slug" dir="ltr" className="min-w-0 flex-1" maxLength={SEO_SLUG_MAX} value={values.slug} onChange={(event) => set({ slug: event.target.value })} />
          {suggestedName && (
            <Button type="button" size="sm" variant="outline" onClick={() => set({ slug: slugify(values.title.trim() || suggestedName) })}>
              <Sparkles aria-hidden="true" className="size-4" />
              {t("seo.makeSlug")}
            </Button>
          )}
        </div>
      </FormField>
      <FormField id="seo-keywords" label={t("seo.keywords")} description={t("seo.keywordsHint")} error={error("keywords")}>
        <Input id="seo-keywords" dir={dir} lang={locale} value={values.keywords} onChange={(event) => set({ keywords: event.target.value })} />
      </FormField>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
        <span>
          <span className="block type-body-sm font-semibold text-fg">{t("seo.noindex")}</span>
          <span className="type-caption text-fg-secondary">{t("seo.noindexHint")}</span>
        </span>
        <Switch checked={values.noindex} onCheckedChange={(checked) => set({ noindex: checked })} />
      </label>

      {(values.title.trim() || values.description.trim()) && (
        <div className="space-y-1 rounded-card border border-border bg-surface-muted/50 p-3" dir={dir} lang={locale}>
          <p className="flex items-center gap-1.5 type-caption text-fg-secondary">
            <Search aria-hidden="true" className="size-3.5" />
            {t("seo.preview")}
          </p>
          <p className="truncate type-body font-semibold text-brand-primary">{values.title.trim() || suggestedName}</p>
          {values.description.trim() && <p className="line-clamp-2 type-body-sm text-fg-secondary">{values.description.trim()}</p>}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        {exists && (
          <Button variant="destructive-outline" disabled={remove.isPending || save.isPending} onClick={() => setConfirming(true)}>
            {t("seo.remove")}
          </Button>
        )}
        <Button
          isLoading={save.isPending}
          disabled={!dirty || remove.isPending}
          onClick={() => {
            setTried(true);

            if (Object.keys(problems).length > 0) return;

            void save
              .mutateAsync({ type, id: entityId, values, locale })
              .then(() => toast.success(t("seo.saved")))
              .catch(showError);
          }}
        >
          {t("common.save")}
        </Button>
      </div>

      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(false)}
          title={t("seo.removeTitle")}
          description={t("seo.removeHint", { language: t(`seo.locales.${locale}`) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("seo.remove")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync({ type, id: entityId, locale });
            setValues({ title: "", description: "", slug: "", keywords: "", noindex: false });
            toast.success(t("seo.removed"));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

function ItemPicker({ value, branchId, onChange }: { value: string; branchId: string; onChange: (id: string, name: string) => void }) {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const query = useItems({ search: term.trim() || undefined, status: "active", limit: 50 });
  const rows = (query.data?.items ?? []).filter((item) => item.branch_id === null || item.branch_id === branchId);

  return (
    <Combobox
      id="seo-item"
      value={value}
      placeholder={t("seo.pickItem")}
      emptyLabel={t("seo.noItems")}
      isLoading={query.isFetching}
      loadingLabel={t("seo.searching")}
      onQueryChange={setSearch}
      onValueChange={(id) => onChange(id, pickName(rows.find((row) => row.id === id) ?? { name: "" }, language))}
      options={rows.map((item) => ({ value: item.id, label: pickName(item, language) }))}
    />
  );
}

/*
 * ==========================================
 * SEO — on the online settings page (C1 §7)
 * ==========================================
 *
 * The branch, a category or an item, in Arabic
 * or English: title, description, link name
 * (slug), keywords and "hide from search".
 */
export function SeoCard({
  branchId,
}: {
  branchId: string;
}) {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const { branches } = useBranchContext();
  const branch = branches.find((row) => row.id === branchId);
  const seo = usePublicSeo(branch?.code ?? "");
  const categories = useCategories();
  const [type, setType] = useState<SeoType>("branch");
  const [locale, setLocale] = useState<SeoLocale>(language.startsWith("ar") ? "ar" : "en");
  const [categoryId, setCategoryId] = useState("");
  const [item, setItem] = useState<{ id: string; name: string }>({ id: "", name: "" });
  const categoryRows = useMemo(() => flattenCategories(categories.data ?? []).filter((row) => row.status === "active" && (row.branch_id === null || row.branch_id === branchId)), [categories.data, branchId]);
  const entityId = type === "branch" ? branchId : type === "category" ? categoryId : item.id;
  const name = type === "branch" ? (branch?.name ?? "") : type === "category" ? pickName(categoryRows.find((row) => row.id === categoryId) ?? { name: "" }, locale) : item.name;
  const offline = seo.isError && toApiError(seo.error).status === 404;

  return (
    <Card title={t("seo.title")} description={t("seo.description")}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="seo-type" label={t("seo.what")}>
          <Select aria-label={t("seo.what")} dir={i18n.dir()} value={type} onValueChange={(next) => setType(next as SeoType)} options={SEO_TYPES.map((value) => ({ value, label: t(`seo.types.${value}`) }))} />
        </FormField>
        {type === "category" && (
          <FormField id="seo-category" label={t("seo.types.category")}>
            <Select aria-label={t("seo.types.category")} dir={i18n.dir()} value={categoryId} placeholder={t("seo.pickCategory")} onValueChange={setCategoryId} options={categoryRows.map((row) => ({ value: row.id, label: pickName(row, language) }))} />
          </FormField>
        )}
        {type === "item" && (
          <FormField id="seo-item" label={t("seo.types.item")}>
            <ItemPicker value={item.id} branchId={branchId} onChange={(id, itemName) => setItem({ id, name: itemName })} />
          </FormField>
        )}
      </div>
      <SegmentedControl aria-label={t("seo.language")} dir={i18n.dir()} size="sm" value={locale} onValueChange={(value) => setLocale(value as SeoLocale)} options={SEO_LOCALES.map((value) => ({ value, label: t(`seo.locales.${value}`) }))} />

      {offline && <InfoBanner tone="warning" title={t("seo.offline")} description={t("seo.offlineHint")} />}

      {!entityId ? (
        <InfoBanner tone="neutral" title={t(type === "category" ? "seo.pickCategory" : "seo.pickItem")} />
      ) : seo.isPending && Boolean(branch?.code) ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <SeoForm key={`${type}:${entityId}:${locale}`} type={type} entityId={entityId} locale={locale} map={seo.data ?? {}} suggestedName={name} />
      )}
    </Card>
  );
}
