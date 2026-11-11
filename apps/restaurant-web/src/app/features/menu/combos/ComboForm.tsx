import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Eye,
  ImagePlus,
  Trash2,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  DigitalMenu,
  formatMenuPrice,
  workingBranding,
} from "@onsetway/menu-renderer";

import {
  Button,
  Checkbox,
  Combobox,
  DeviceFrame,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Skeleton,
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
  BarcodesSection,
  NamesFields,
  ScheduleEditor,
  Section,
} from "../menu-ui";

import {
  BranchSchedule,
} from "../items/ItemBranchTab";

import {
  useItemSchedule,
} from "../items/items";

import {
  useMenuLanguages,
} from "../use-menu-languages";

import {
  ComboSlotsEditor,
} from "./ComboSlotsEditor";

import {
  ALLERGENS,
  BADGE_MAX,
  comboProblems,
  DESCRIPTION_MAX,
  missingCurrencies,
  previewComboMenu,
  priceRange,
  SALES_CHANNELS,
  useSaveCombo,
  type ComboStatus,
  type ComboValues,
} from "./combos";

const NO_CATEGORY = "none";
const ALL = "all";

/*
 * One branch's own hours for a saved combo
 * (GET / PUT …/availability-schedule?branch_id=).
 */
function ComboBranchSchedule({
  comboId,
  branchId,
}: {
  comboId: string;
  branchId: string;
}) {
  const schedule =
    useItemSchedule(comboId, branchId, "/menu/combos");

  if (schedule.isError) {
    return (
      <QueryErrorState
        error={schedule.error}
        onRetry={() => {
          void schedule.refetch();
        }}
      />
    );
  }

  if (!schedule.data) return <Skeleton className="h-24 w-full" />;

  return (
    <BranchSchedule
      key={branchId}
      itemId={comboId}
      branchId={branchId}
      reply={schedule.data}
      owner="/menu/combos"
      sourceKey="combos.scheduleSource"
    />
  );
}

/*
 * ==========================================
 * COMBO FORM — add (/menu/combos/new) and edit
 * ==========================================
 *
 * The form on one side; on the other the price
 * range and the combo in the guest menu's own
 * design. `status` is the saved combo's.
 */
export function ComboForm({
  initial,
  status = null,
  readOnly = false,
  onSaved,
}: {
  initial: ComboValues;
  status?: ComboStatus | null;
  readOnly?: boolean;
  onSaved: (id: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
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

  const taxGroups =
    useTaxGroups();

  const restaurant =
    useRestaurantProfile();

  const branding =
    useMenuBranding();

  const save =
    useSaveCombo();

  const {
    branches,
  } =
    useBranchContext();

  const [
    values,
    setValues,
  ] =
    useState<ComboValues>(initial);

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const [
    tried,
    setTried,
  ] =
    useState<"save" | "publish" | null>(null);

  const previewRef =
    useRef<HTMLDivElement>(null);

  const urls =
    useRef(new Set<string>());

  useEffect(() => {
    const created = urls.current;

    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const set =
    (patch: Partial<ComboValues>) => {
      setDirty(true);
      setValues((current) => ({ ...current, ...patch }));
    };

  const extraCurrencies =
    settings.data?.extra_currencies ?? [];

  const currency =
    settings.data?.base_currency ?? "";

  const publishing =
    tried === "publish" || status === "active";

  const problems =
    comboProblems(values, languages, publishing);

  const shown =
    (field: keyof typeof problems) => {
      const key = tried ? problems[field] : undefined;

      return key ? t(key) : undefined;
    };

  const missing =
    missingCurrencies(values, extraCurrencies);

  const range =
    priceRange(values);

  /*
   * Hours per branch (v2.0 §2.5): "all" is the
   * general schedule, saved with the form; a
   * branch's own hours save on their own.
   */
  const [
    scheduleBranch,
    setScheduleBranch,
  ] =
    useState(ALL);

  const scheduleBranches =
    branches.filter((branch) => initial.branchId === ALL || branch.id === initial.branchId);

  const allCategories =
    useMemo(() => flattenCategories(categories.data ?? []).filter((row) => row.status === "active" || row.id === initial.categoryId), [categories.data, initial.categoryId]);

  const category =
    allCategories.find((row) => row.id === values.categoryId);

  const design =
    useMemo(() => {
      if (!branding.data) return null;

      return branding.data.published?.branding ?? workingBranding(branding.data);
    }, [branding.data]);

  const menu =
    useMemo(() => previewComboMenu(values, languages, currency || "JOD"), [values, languages, currency]);

  const pickImage =
    (file: File | undefined) => {
      if (!file) return;

      const problem = imageProblem(file);

      if (problem) {
        toast.error(t(problem));

        return;
      }

      const url = URL.createObjectURL(file);

      urls.current.add(url);
      set({ image: { file, url } });
    };

  const submit =
    async (next: "active" | null) => {
      const publish = next === "active" || status === "active";

      setTried(next === "active" ? "publish" : "save");

      const found = comboProblems(values, languages, publish);

      if (Object.keys(found).length || (publish && missing.length)) {
        toast.error(t("combos.errors.fixFirst"));

        return;
      }

      try {
        const result = await save.mutateAsync({ values, status: next, primary: languages[0] ?? "ar", onProgress: setValues });

        setDirty(false);
        toast.success(t(next === "active" ? "combos.published" : status ? "combos.saved" : "combos.savedDraft"));

        const id = result.id;

        if (id) window.setTimeout(() => onSaved(id), 0);
      } catch (error) {
        const apiError = toApiError(error);

        if (apiError.code === "DUPLICATE_BARCODE") {
          toast.error(t("combos.errors.duplicateBarcode"));

          return;
        }

        if (apiError.code === "EMPTY_COMBO_SLOT" && typeof apiError.data.slot_name === "string") {
          toast.error(t("combos.errors.emptySlot", { slot: apiError.data.slot_name, count: Math.max(Number(apiError.data.min_select) || 0, 1) }));

          return;
        }

        showError(error);
      }
    };

  return (
    <section className="space-y-5 pb-24">
      <LeavePageGuard when={dirty} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <fieldset
          disabled={readOnly}
          className="min-w-0 space-y-5"
        >
          <Section title={t("combos.sections.basic")}>
            <NamesFields
              id="combo-name"
              label={t("shared.name")}
              value={values.names}
              languages={languages}
              max={NAME_MAX}
              error={shown("names")}
              onChange={(names) => set({ names })}
            />
            <NamesFields
              id="combo-description"
              label={t("combos.comboDescription")}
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
                id="combo-category"
                label={t("items.category")}
                description={t("combos.categoryHint")}
              >
                <Combobox
                  aria-label={t("items.category")}
                  value={values.categoryId || NO_CATEGORY}
                  placeholder={t("items.chooseCategory")}
                  emptyLabel={t("items.noCategories")}
                  onValueChange={(value) => {
                    const categoryId = value === NO_CATEGORY ? "" : value;
                    const row = allCategories.find((other) => other.id === categoryId);

                    set({ categoryId, ...(row?.branch_id && !initial.id ? { branchId: row.branch_id } : {}) });
                  }}
                  options={[{ value: NO_CATEGORY, label: t("combos.noCategory") }, ...allCategories.map((row) => ({ value: row.id, label: pickName(row, language) }))]}
                />
              </FormField>
              <FormField
                id="combo-branch"
                label={t("shared.branch")}
                description={t("combos.branchHint")}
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
                id="combo-sku"
                label={t("items.sku")}
                description={t("items.skuHint")}
                error={shown("sku")}
              >
                <Input
                  id="combo-sku"
                  dir="ltr"
                  maxLength={60}
                  value={values.sku}
                  onChange={(event) => set({ sku: event.target.value })}
                />
              </FormField>
              <FormField
                id="combo-order"
                label={t("items.sortOrder")}
                description={t("items.sortOrderHint")}
              >
                <Input
                  id="combo-order"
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
                <span className="type-caption text-fg-secondary">{t("combos.featuredHint")}</span>
              </span>
              <Switch
                checked={values.featured}
                onCheckedChange={(featured) => set({ featured })}
              />
            </label>
          </Section>

          <Section
            title={t("combos.sections.price")}
            description={t("combos.priceHint")}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="combo-price"
                label={t("items.basePrice", { currency })}
                required
                error={shown("price")}
              >
                <Input
                  id="combo-price"
                  inputMode="decimal"
                  dir="ltr"
                  value={values.price}
                  onChange={(event) => set({ price: event.target.value })}
                />
              </FormField>
              <FormField
                id="combo-tax"
                label={t("items.taxGroup")}
                description={t("combos.taxGroupHint")}
              >
                <Select
                  aria-label={t("items.taxGroup")}
                  dir={i18n.dir()}
                  value={values.taxCode || "none"}
                  onValueChange={(code) => set({ taxCode: code === "none" ? "" : code })}
                  options={[{ value: "none", label: t("items.noTaxGroup") }, ...(taxGroups.data ?? []).filter((group) => group.isActive || group.code === values.taxCode).map((group) => ({ value: group.code, label: group.name }))]}
                />
              </FormField>
              {extraCurrencies.map((code) => (
                <FormField
                  key={code}
                  id={`combo-price-${code}`}
                  label={t("items.currencyPrice", { currency: code })}
                  required
                  description={t("combos.currencyPriceHint")}
                  error={shown("currency") ?? (tried === "publish" && missing.includes(code) ? t("combos.errors.price") : undefined)}
                >
                  <Input
                    id={`combo-price-${code}`}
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
            title={t("combos.sections.slots")}
            description={t("combos.slotsHint")}
          >
            <ComboSlotsEditor
              slots={values.slots}
              languages={languages}
              branchId={values.branchId}
              currency={currency}
              showProblems={Boolean(tried)}
              publishing={publishing}
              readOnly={readOnly}
              onChange={(slots) => set({ slots })}
              onRemoveSaved={(slotId) => set({ removedSlotIds: [...values.removedSlotIds, slotId] })}
            />
            {shown("slots") && <p className="type-caption text-danger">{shown("slots")}</p>}
          </Section>

          <Section title={t("combos.sections.image")}>
            <div className="flex flex-wrap items-center gap-4">
              {values.image ? (
                <div className="relative w-40 overflow-hidden rounded-card border border-border">
                  <img
                    alt=""
                    src={values.image.url}
                    className="aspect-square w-full object-cover"
                  />
                  {!readOnly && (
                    <span className="absolute bottom-1 end-1 rounded-control bg-surface p-0.5">
                      <IconButton
                        type="button"
                        variant="ghost"
                        aria-label={t("items.removeImage")}
                        icon={<Trash2 />}
                        onClick={() => set({ image: null, imageRemoved: Boolean(initial.image) })}
                      />
                    </span>
                  )}
                </div>
              ) : null}
              {!readOnly && (
                <label className="flex aspect-square w-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-border p-2 text-center text-fg-secondary focus-within:ring-2 focus-within:ring-focus-ring">
                  <ImagePlus
                    aria-hidden="true"
                    className="size-6"
                  />
                  <span className="type-caption">{values.image ? t("combos.replaceImage") : t("combos.addImage")}</span>
                  <input
                    type="file"
                    className="sr-only"
                    accept={IMAGE_TYPES.join(",")}
                    onChange={(event) => {
                      pickImage(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>
            {shown("image") && <p className="type-caption text-danger">{shown("image")}</p>}
          </Section>

          <Section title={t("combos.sections.details")}>
            <div className="space-y-1">
              <NamesFields
                id="combo-badge"
                label={t("items.badge")}
                value={values.badges}
                languages={languages}
                max={BADGE_MAX}
                optional
                error={shown("badges")}
                onChange={(badges) => set({ badges })}
              />
              <p className="type-caption text-fg-secondary">{t("combos.badgeHint", { count: BADGE_MAX })}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="combo-calories"
                label={t("items.calories")}
                error={shown("calories")}
              >
                <Input
                  id="combo-calories"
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
              <p className="type-caption text-fg-secondary">{t("combos.channelsHint")}</p>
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
          </Section>

          <BarcodesSection
            rows={values.barcodes}
            error={shown("barcodes")}
            onChange={(barcodes, removedId) => set({ barcodes, ...(removedId ? { removedBarcodeIds: [...values.removedBarcodeIds, removedId] } : {}) })}
          />

          <Section
            title={t("combos.sections.availability")}
            description={t(scheduleBranch === ALL ? "combos.availabilityHint" : "combos.branchScheduleHint")}
          >
            {initial.id && scheduleBranches.length > 0 && (
              <FormField
                id="combo-schedule-branch"
                label={t("combos.scheduleFor")}
                className="max-w-sm"
              >
                <Select
                  aria-label={t("combos.scheduleFor")}
                  dir={i18n.dir()}
                  value={scheduleBranch}
                  onValueChange={setScheduleBranch}
                  options={[{ value: ALL, label: t("combos.generalSchedule") }, ...scheduleBranches.map((branch) => ({ value: branch.id, label: branch.name }))]}
                />
              </FormField>
            )}
            {scheduleBranch === ALL ? (
              <>
                <ScheduleEditor
                  rows={values.schedule}
                  onChange={(schedule) => set({ schedule, scheduleSaved: false })}
                />
                {shown("schedule") && <p className="type-caption text-danger">{shown("schedule")}</p>}
              </>
            ) : (
              <ComboBranchSchedule
                comboId={initial.id ?? ""}
                branchId={scheduleBranch}
              />
            )}
          </Section>
        </fieldset>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-4">
          <section className="space-y-3 rounded-card border border-border bg-surface p-4">
            <h2 className="type-body font-semibold text-fg">{t("combos.summaryTitle")}</h2>
            <dl className="space-y-2 type-body-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-fg-secondary">{t("combos.slotCount")}</dt>
                <dd className="font-semibold text-fg">{values.slots.length}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-fg-secondary">{t("combos.guestPays")}</dt>
                <dd
                  className="font-semibold text-fg"
                  dir="ltr"
                >
                  {range
                    ? range.min === range.max
                      ? formatMenuPrice(String(range.min), currency, language)
                      : `${formatMenuPrice(String(range.min), currency, language)} – ${formatMenuPrice(String(range.max), currency, language)}`
                    : "—"}
                </dd>
              </div>
            </dl>
            <p className="type-caption text-fg-secondary">{t("combos.addonsNote")}</p>
            {missing.length > 0 && (
              <InfoBanner
                tone="warning"
                title={t("combos.missingCurrencies", { currencies: new Intl.ListFormat(language).format(missing) })}
              />
            )}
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
