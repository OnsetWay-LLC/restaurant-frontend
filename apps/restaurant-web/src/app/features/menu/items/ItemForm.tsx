import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Check,
  Circle,
  Eye,
  ImagePlus,
  Plus,
  Star,
  Trash2,
} from "lucide-react";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  DigitalMenu,
  workingBranding,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  Checkbox,
  Combobox,
  DeviceFrame,
  FormField,
  IconButton,
  Input,
  Select,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  apiMediaBase,
} from "../../../lib/media-base";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  useRestaurantProfile,
} from "../../organization/restaurant/restaurant.queries";

import {
  useMenuBranding,
} from "../../settings/menu-branding/menu-branding.queries";

import {
  useTaxGroups,
} from "../../tax/tax.queries";

import {
  flattenCategories,
  useCategories,
} from "../categories/categories";

import {
  imageProblem,
  IMAGE_TYPES,
  NAME_MAX,
  pickName,
  useMenuSettings,
} from "../menu-common";

import {
  NamesFields,
  ScheduleEditor,
  Section,
} from "../menu-ui";

import {
  useModifierGroups,
} from "../modifiers/modifiers";

import {
  useMenuLanguages,
} from "../use-menu-languages";

import {
  ALLERGENS,
  BADGE_MAX,
  BARCODE_TYPES,
  BUILDER_KINDS,
  canPublish,
  checklist,
  DESCRIPTION_MAX,
  itemProblems,
  MAX_IMAGES,
  moveToCover,
  previewMenu,
  SALES_CHANNELS,
  useSaveItem,
  type BarcodeType,
  type ItemStatus,
  type ItemValues,
} from "./items";

let keySeq = 0;

function nextKey(prefix: string): string {
  keySeq += 1;

  return `${prefix}-${keySeq}`;
}

/*
 * ==========================================
 * ITEM FORM — add (/menu/items/new) and edit
 * ==========================================
 *
 * The form on one side, and on the other how much
 * is done and the real guest menu in the
 * restaurant's own design. `status` is the saved
 * item's (none while adding).
 */
export function ItemForm({
  initial,
  status = null,
  readOnly = false,
  onSaved,
}: {
  initial: ItemValues;
  status?: ItemStatus | null;
  readOnly?: boolean;
  onSaved: (id: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const {
    t: tBranding,
  } =
    useTranslation(
      "restaurant/menu-branding",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const languages =
    useMenuLanguages();

  const settings =
    useMenuSettings();

  const categories =
    useCategories();

  const groups =
    useModifierGroups();

  const taxGroups =
    useTaxGroups();

  const restaurant =
    useRestaurantProfile();

  const branding =
    useMenuBranding();

  const save =
    useSaveItem();

  const {
    branches,
  } =
    useBranchContext();

  const [
    values,
    setValues,
  ] =
    useState<ItemValues>(initial);

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const [
    tried,
    setTried,
  ] =
    useState(false);

  const previewRef =
    useRef<HTMLDivElement>(null);

  const urls =
    useRef(new Set<string>());

  useEffect(() => {
    const created = urls.current;

    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const set =
    (patch: Partial<ItemValues>) => {
      setDirty(true);
      setValues((current) => ({ ...current, ...patch }));
    };

  const extraCurrencies =
    settings.data?.extra_currencies ?? [];

  const currency =
    settings.data?.base_currency ?? "";

  const problems =
    itemProblems(values, languages);

  const rows =
    checklist(values, languages, extraCurrencies);

  const shown =
    (field: keyof typeof problems) => {
      const key = tried ? problems[field] : undefined;

      return key ? t(key) : undefined;
    };

  const allCategories =
    useMemo(() => flattenCategories(categories.data ?? []).filter((row) => row.status === "active" || row.id === initial.categoryId), [categories.data, initial.categoryId]);

  const allGroups =
    useMemo(() => (groups.data ?? []).filter((group) => group.status === "active" || initial.linkedGroupIds.includes(group.id)), [groups.data, initial.linkedGroupIds]);

  const category =
    allCategories.find((row) => row.id === values.categoryId);

  /*
   * The published design: what guests really see.
   */
  const design =
    useMemo(() => {
      if (!branding.data) return null;

      return branding.data.published?.branding ?? workingBranding(branding.data);
    }, [branding.data]);

  const menu =
    useMemo(
      () =>
        previewMenu(values, {
          languages,
          currency: currency || "JOD",
          categoryName: category ? pickName(category, language) : t("items.previewCategory"),
          groups: values.groupIds.flatMap((id, index) => {
            const group = allGroups.find((row) => row.id === id);

            return group
              ? [{
                  id: group.id,
                  name: group.name,
                  names: group.names ?? {},
                  min_select: group.min_select,
                  max_select: group.max_select,
                  is_required: group.is_required,
                  display_order: index,
                  options: group.options
                    .filter((option) => option.status === "active")
                    .map((option) => ({
                      id: option.id,
                      name: option.name,
                      names: option.names ?? {},
                      price_delta: option.price_delta,
                      is_default: Boolean(option.is_default),
                      sort_order: option.sort_order,
                      layer_art: option.layer_art ?? null,
                      layer_count: option.layer_count ?? null,
                      layer_image_url: option.layer_image_url ?? null,
                    })),
                }]
              : [];
          }),
        }),
      [values, languages, currency, category, language, t, allGroups],
    );

  const addFiles =
    (files: FileList | null) => {
      if (!files) return;

      const room = MAX_IMAGES - values.images.length;
      const picked = [...files];
      const good = picked.filter((file) => !imageProblem(file)).slice(0, room);
      const firstBad = picked.map((file) => imageProblem(file)).find(Boolean);

      if (firstBad) toast.error(t(firstBad));
      if (picked.length > room) toast.error(t("items.errors.tooManyImages", { count: MAX_IMAGES }));

      const added = good.map((file) => {
        const url = URL.createObjectURL(file);

        urls.current.add(url);

        return { key: nextKey("image"), file, url, uploaded: false };
      });

      set({ images: [...values.images, ...added] });
    };

  /*
   * A published item stays complete: saving it
   * needs what publishing needs.
   */
  const submit =
    async (next: "active" | null) => {
      setTried(true);

      if (Object.keys(problems).length || ((next === "active" || status === "active") && !canPublish(rows))) {
        toast.error(t("items.errors.fixFirst"));

        return;
      }

      try {
        const result = await save.mutateAsync({ values, status: next, onProgress: setValues });

        setDirty(false);
        toast.success(t(next === "active" ? "items.published" : status ? "items.saved" : "items.savedDraft"));

        const id = result.values.id;

        if (id) window.setTimeout(() => onSaved(id), 0);
      } catch (error) {
        showError(error);
      }
    };

  /*
   * A picture or barcode the server has goes when
   * the item is saved.
   */
  const removeImage =
    (key: string) => {
      const row = values.images.find((image) => image.key === key);

      set({ images: values.images.filter((image) => image.key !== key), ...(row?.id ? { removedImageIds: [...values.removedImageIds, row.id] } : {}) });
    };

  const removeBarcode =
    (key: string) => {
      const row = values.barcodes.find((barcode) => barcode.key === key);

      set({ barcodes: values.barcodes.filter((barcode) => barcode.key !== key), ...(row?.id && row.saved ? { removedBarcodeIds: [...values.removedBarcodeIds, row.id] } : {}) });
    };

  return (
    <section className="space-y-5 pb-24">
      <LeavePageGuard when={dirty} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <fieldset
          disabled={readOnly}
          className="min-w-0 space-y-5"
        >
          <Section title={t("items.sections.basic")}>
            <NamesFields
              id="item-name"
              label={t("shared.name")}
              value={values.names}
              languages={languages}
              max={NAME_MAX}
              error={shown("names")}
              onChange={(names) => set({ names })}
            />
            <NamesFields
              id="item-description"
              label={t("items.itemDescription")}
              value={values.descriptions}
              languages={languages}
              max={DESCRIPTION_MAX}
              multiline
              optional
              error={shown("descriptions")}
              onChange={(descriptions) => set({ descriptions })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="item-category"
                label={t("items.category")}
                required
                error={shown("category")}
              >
                <Combobox
                  aria-label={t("items.category")}
                  value={values.categoryId}
                  placeholder={t("items.chooseCategory")}
                  emptyLabel={t("items.noCategories")}
                  onValueChange={(categoryId) => {
                    const row = allCategories.find((other) => other.id === categoryId);

                    set({ categoryId, ...(row?.branch_id ? { branchId: row.branch_id } : {}) });
                  }}
                  options={allCategories.map((row) => ({ value: row.id, label: pickName(row, language) }))}
                />
              </FormField>
              <FormField
                id="item-branch"
                label={t("shared.branch")}
              >
                <Select
                  aria-label={t("shared.branch")}
                  dir={i18n.dir()}
                  value={values.branchId}
                  disabled={Boolean(category?.branch_id || initial.id)}
                  onValueChange={(branchId) => set({ branchId })}
                  options={[{ value: "all", label: t("shared.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
                />
              </FormField>
              <FormField
                id="item-sku"
                label={t("items.sku")}
                description={t("items.skuHint")}
                error={shown("sku")}
              >
                <Input
                  id="item-sku"
                  dir="ltr"
                  maxLength={60}
                  value={values.sku}
                  onChange={(event) => set({ sku: event.target.value })}
                />
              </FormField>
              <FormField
                id="item-order"
                label={t("items.sortOrder")}
                description={t("items.sortOrderHint")}
              >
                <Input
                  id="item-order"
                  inputMode="numeric"
                  dir="ltr"
                  value={values.sortOrder}
                  onChange={(event) => set({ sortOrder: event.target.value.replace(/\D/g, "") })}
                />
              </FormField>
            </div>
            <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
              <span>
                <span className="block type-body-sm font-semibold text-fg">{t("items.featured")}</span>
                <span className="type-caption text-fg-secondary">{t("items.featuredHint")}</span>
              </span>
              <Switch
                checked={values.featured}
                onCheckedChange={(featured) => set({ featured })}
              />
            </label>
          </Section>

          <Section title={t("items.sections.price")}>
            <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
              <span>
                <span className="block type-body-sm font-semibold text-fg">{t("items.openPrice")}</span>
                <span className="type-caption text-fg-secondary">{t("items.openPriceHint")}</span>
              </span>
              <Switch
                checked={values.isOpenPrice}
                onCheckedChange={(isOpenPrice) => set({ isOpenPrice })}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              {values.isOpenPrice ? (
                <>
                  <FormField
                    id="item-min"
                    label={t("items.minAmount", { currency })}
                    required
                    error={shown("range")}
                  >
                    <Input
                      id="item-min"
                      inputMode="decimal"
                      dir="ltr"
                      value={values.min}
                      onChange={(event) => set({ min: event.target.value })}
                    />
                  </FormField>
                  <FormField
                    id="item-max"
                    label={t("items.maxAmount", { currency })}
                    required
                  >
                    <Input
                      id="item-max"
                      inputMode="decimal"
                      dir="ltr"
                      value={values.max}
                      onChange={(event) => set({ max: event.target.value })}
                    />
                  </FormField>
                </>
              ) : (
                <FormField
                  id="item-price"
                  label={t("items.basePrice", { currency })}
                  required
                  error={shown("price")}
                >
                  <Input
                    id="item-price"
                    inputMode="decimal"
                    dir="ltr"
                    value={values.price}
                    onChange={(event) => set({ price: event.target.value })}
                  />
                </FormField>
              )}
              <FormField
                id="item-tax"
                label={t("items.taxGroup")}
                description={t("items.taxGroupHint")}
              >
                <Select
                  aria-label={t("items.taxGroup")}
                  dir={i18n.dir()}
                  value={values.taxCode || "none"}
                  onValueChange={(code) => set({ taxCode: code === "none" ? "" : code })}
                  options={[{ value: "none", label: t("items.noTaxGroup") }, ...(taxGroups.data ?? []).filter((group) => group.isActive).map((group) => ({ value: group.code, label: group.name }))]}
                />
              </FormField>
              {!values.isOpenPrice && extraCurrencies.map((code) => (
                <FormField
                  key={code}
                  id={`item-price-${code}`}
                  label={t("items.currencyPrice", { currency: code })}
                  required
                  description={t("items.currencyPriceHint")}
                  error={shown("currency")}
                >
                  <Input
                    id={`item-price-${code}`}
                    inputMode="decimal"
                    dir="ltr"
                    value={values.currencyPrices[code] ?? ""}
                    onChange={(event) => set({ currencyPrices: { ...values.currencyPrices, [code]: event.target.value } })}
                  />
                </FormField>
              ))}
            </div>
          </Section>

          <Section
            title={t("items.sections.images")}
            aside={<span className="type-caption text-fg-secondary">{t("items.imageCount", { used: values.images.length, max: MAX_IMAGES })}</span>}
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {values.images.map((image, index) => (
                <div
                  key={image.key}
                  className="relative overflow-hidden rounded-card border border-border"
                >
                  <img
                    alt=""
                    src={image.url}
                    className="aspect-square w-full object-cover"
                  />
                  {index === 0 && <Badge variant="success" className="absolute start-1 top-1">{t("items.cover")}</Badge>}
                  <span className="absolute bottom-1 end-1 flex gap-1 rounded-control bg-surface p-0.5">
                    {index > 0 && (
                      <IconButton
                        type="button"
                        variant="ghost"
                        aria-label={t("items.makeCover")}
                        icon={<Star />}
                        onClick={() => set({ images: moveToCover(values.images, image.key) })}
                      />
                    )}
                    <IconButton
                      type="button"
                      variant="ghost"
                      aria-label={t("items.removeImage")}
                      icon={<Trash2 />}
                      onClick={() => removeImage(image.key)}
                    />
                  </span>
                </div>
              ))}
              {values.images.length < MAX_IMAGES && (
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-border p-2 text-center text-fg-secondary focus-within:ring-2 focus-within:ring-focus-ring">
                  <ImagePlus
                    aria-hidden="true"
                    className="size-6"
                  />
                  <span className="type-caption">{t("items.addImages")}</span>
                  <input
                    type="file"
                    multiple
                    className="sr-only"
                    accept={IMAGE_TYPES.join(",")}
                    onChange={(event) => {
                      addFiles(event.target.files);
                      event.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>
            <p className="type-caption text-fg-secondary">{t("items.imagesHint")}</p>
            {shown("images") && <p className="type-caption text-danger">{shown("images")}</p>}
          </Section>

          <Section title={t("items.sections.details")}>
            <div className="space-y-1">
              <NamesFields
                id="item-badge"
                label={t("items.badge")}
                value={values.badges}
                languages={languages}
                max={BADGE_MAX}
                optional
                error={shown("badges")}
                onChange={(badges) => set({ badges })}
              />
              <p className="type-caption text-fg-secondary">{t("items.badgeLabelsHint", { count: BADGE_MAX })}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="item-calories"
                label={t("items.calories")}
                error={shown("calories")}
              >
                <Input
                  id="item-calories"
                  inputMode="numeric"
                  dir="ltr"
                  value={values.calories}
                  onChange={(event) => set({ calories: event.target.value })}
                />
              </FormField>
            </div>
            <fieldset className="space-y-2">
              <legend className="type-body-sm font-semibold text-fg">{t("items.allergensTitle")}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ALLERGENS.map((code) => (
                  <label
                    key={code}
                    className="flex items-center gap-2 type-body-sm text-fg"
                  >
                    <Checkbox
                      checked={values.allergens.includes(code)}
                      onCheckedChange={(checked) => set({ allergens: checked === true ? [...values.allergens, code] : values.allergens.filter((other) => other !== code) })}
                    />
                    {t(`items.allergens.${code}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="type-body-sm font-semibold text-fg">{t("items.channelsTitle")}</legend>
              <p className="type-caption text-fg-secondary">{t("items.channelsHint")}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {SALES_CHANNELS.map((code) => (
                  <label
                    key={code}
                    className="flex items-center gap-2 type-body-sm text-fg"
                  >
                    <Checkbox
                      checked={values.channels.includes(code)}
                      onCheckedChange={(checked) => set({ channels: checked === true ? [...values.channels, code] : values.channels.filter((other) => other !== code) })}
                    />
                    {t(`items.channels.${code}`)}
                  </label>
                ))}
              </div>
              {shown("channels") && <p className="type-caption text-danger">{shown("channels")}</p>}
            </fieldset>
            <FormField
              id="item-builder"
              label={t("items.builder")}
              description={t("items.builderDishHint")}
            >
              <Select
                aria-label={t("items.builder")}
                dir={i18n.dir()}
                value={values.builder}
                onValueChange={(builder) => set({ builder })}
                options={[{ value: "none", label: t("items.noBuilder") }, ...BUILDER_KINDS.map((kind) => ({ value: kind, label: tBranding(`builder.kinds.${kind}`) }))]}
              />
            </FormField>
          </Section>

          <Section
            title={t("items.sections.barcodes")}
            aside={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => set({ barcodes: [...values.barcodes, { key: nextKey("barcode"), barcode: "", type: "other", isPrimary: values.barcodes.length === 0, saved: false }] })}
              >
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("items.addBarcode")}
              </Button>
            }
          >
            {values.barcodes.length === 0 && <p className="type-body-sm text-fg-secondary">{t("items.noBarcodes")}</p>}
            {values.barcodes.map((row) => {
              const patch = (change: Partial<typeof row>) => set({ barcodes: values.barcodes.map((other) => (other.key === row.key ? { ...other, ...change } : other)) });

              return (
                <div
                  key={row.key}
                  className="flex flex-wrap items-end gap-3"
                >
                  <FormField
                    id={row.key}
                    label={t("items.barcode")}
                    className="min-w-40 flex-1 gap-1"
                  >
                    <Input
                      id={row.key}
                      dir="ltr"
                      maxLength={60}
                      disabled={row.saved}
                      value={row.barcode}
                      onChange={(event) => patch({ barcode: event.target.value })}
                    />
                  </FormField>
                  <FormField
                    id={`${row.key}-type`}
                    label={t("items.barcodeType")}
                    className="w-32 gap-1"
                  >
                    <Select
                      aria-label={t("items.barcodeType")}
                      dir={i18n.dir()}
                      value={row.type}
                      disabled={row.saved}
                      onValueChange={(type) => patch({ type: type as BarcodeType })}
                      options={BARCODE_TYPES.map((type) => ({ value: type, label: t(`items.barcodeTypes.${type}`) }))}
                    />
                  </FormField>
                  <label className="flex items-center gap-2 pb-2 type-body-sm text-fg">
                    <Checkbox
                      checked={row.isPrimary}
                      disabled={row.saved}
                      onCheckedChange={(checked) => set({ barcodes: values.barcodes.map((other) => ({ ...other, isPrimary: other.key === row.key ? checked === true : checked === true ? false : other.isPrimary })) })}
                    />
                    {t("items.primaryBarcode")}
                  </label>
                  <IconButton
                    type="button"
                    variant="ghost"
                    aria-label={t("items.removeBarcode")}
                    icon={<Trash2 />}
                    onClick={() => removeBarcode(row.key)}
                  />
                </div>
              );
            })}
            {shown("barcodes") && <p className="type-caption text-danger">{shown("barcodes")}</p>}
          </Section>

          <Section title={t("items.sections.addons")}>
            {allGroups.length === 0 ? (
              <p className="type-body-sm text-fg-secondary">{t("items.noGroups")}</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {allGroups.map((group) => {
                  return (
                    <label
                      key={group.id}
                      className="flex items-start gap-2 rounded-card border border-border p-3"
                    >
                      <Checkbox
                        checked={values.groupIds.includes(group.id)}
                        onCheckedChange={(checked) => set({ groupIds: checked === true ? [...values.groupIds, group.id] : values.groupIds.filter((id) => id !== group.id) })}
                      />
                      <span className="min-w-0">
                        <bdi className="block type-body-sm font-semibold text-fg">{pickName(group, language)}</bdi>
                        <span className="type-caption text-fg-secondary">{t(group.is_required ? "modifiers.requiredRange" : "modifiers.optionalRange", { min: group.min_select, max: group.max_select })}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </Section>

          <Section title={t("items.sections.availability")}>
            <ScheduleEditor
              rows={values.schedule}
              onChange={(schedule) => set({ schedule, scheduleSaved: false })}
            />
            {shown("schedule") && <p className="type-caption text-danger">{shown("schedule")}</p>}
          </Section>
        </fieldset>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-4">
          <section className="space-y-3 rounded-card border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="type-body font-semibold text-fg">{t("items.checklistTitle")}</h2>
              <span className="type-body-sm font-semibold text-fg-secondary">{t("items.checklistCount", { done: rows.filter((row) => row.done).length, total: rows.length })}</span>
            </div>
            <ul className="space-y-2">
              {rows.map((row) => (
                <li
                  key={row.key}
                  className="flex items-center gap-2 type-body-sm text-fg"
                >
                  {row.done ? (
                    <Check
                      aria-hidden="true"
                      className="size-4 shrink-0 text-success"
                    />
                  ) : (
                    <Circle
                      aria-hidden="true"
                      className="size-4 shrink-0 text-fg-muted"
                    />
                  )}
                  <span className="flex-1">{t(`items.check.${row.key}`)}</span>
                  {row.required && !row.done && <span className="type-caption text-fg-secondary">{t("items.requiredToPublish")}</span>}
                </li>
              ))}
            </ul>
          </section>

          <div ref={previewRef}>
            {design && (
              <DeviceFrame label={t("items.previewLabel")}>
                <DigitalMenu
                  branding={design}
                  menu={menu}
                  language={language}
                  restaurantName={restaurant.data?.name ?? ""}
                  mediaBase={apiMediaBase()}
                  preview
                />
              </DeviceFrame>
            )}
          </div>
        </aside>
      </div>

      <div className={`fixed inset-x-0 bottom-0 z-sticky border-t border-border bg-surface p-3 ${readOnly ? "lg:hidden" : ""}`}>
        <div className="mx-auto flex max-w-screen-xl flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            className="lg:hidden"
            onClick={() => previewRef.current?.scrollIntoView({ behavior: "smooth" })}
          >
            <Eye
              aria-hidden="true"
              className="size-4"
            />
            {t("items.preview")}
          </Button>
          {!readOnly && (
            <Button
              type="button"
              variant={status === "active" ? "primary" : "outline"}
              disabled={save.isPending}
              onClick={() => {
                void submit(null);
              }}
            >
              {save.isPending && status === "active" ? t("shared.saving") : t(status ? "items.saveChanges" : "items.saveDraft")}
            </Button>
          )}
          {!readOnly && status !== "active" && (
            <Button
              type="button"
              disabled={save.isPending}
              onClick={() => {
                void submit("active");
              }}
            >
              {save.isPending ? t("shared.saving") : t("items.publish")}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
