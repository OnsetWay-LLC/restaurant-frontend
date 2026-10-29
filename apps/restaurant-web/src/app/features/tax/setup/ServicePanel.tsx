import {
  useState,
} from "react";

import {
  HandPlatter,
  Percent,
  Plus,
  Save,
  Search,
  UtensilsCrossed,
  X,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  CheckboxList,
  FormField,
  Input,
  SectionCard,
  SegmentedControl,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  FormAlertBox,
  fieldErrorText,
  useErrorToast,
  useServerForm,
} from "@onsetway/app-kit";

import {
  useDebouncedValue,
} from "../../../lib/use-debounced-value";

import {
  serviceFormSchema,
  serviceFormValues,
  toServicePatch,
  type ServiceFormValues,
} from "../tax-logic";

import {
  useMenuItemSearch,
  usePutExemptItems,
  usePutTaxSettings,
  useTaxSettings,
} from "../tax.queries";

import {
  TAX_CHANNELS,
  type TaxSettings,
} from "../tax.types";

/*
 * ==========================================
 * SERVICE CHARGE (§2)
 * ==========================================
 *
 * On a chosen set of channels, a % of the net.
 * When on, the owner must say whether sales
 * tax is charged on it (no default), who it
 * belongs to (the restaurant / the staff) and
 * where it applies. Some items never carry
 * it (the exempt list, replaced as a whole).
 */
function ServiceForm({
  settings,
  canConfigure,
}: {
  settings: TaxSettings;
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const put =
    usePutTaxSettings();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ServiceFormValues>({
      schema: serviceFormSchema,
      defaultValues: serviceFormValues(settings),
      fieldCodes: {
        SERVICE_CHARGE_TAXABLE_UNDEFINED: "taxable",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const enabled =
    useWatch({ control: form.control, name: "enabled" });

  const onSubmit =
    submit(async (values) => {
      const saved = await put.mutateAsync(toServicePatch(values));

      form.reset(serviceFormValues(saved));
      toast.success(t("service.saved"));
    });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="space-y-4"
    >
      {alert && <FormAlertBox alert={alert} />}

      <Controller
        control={form.control}
        name="enabled"
        render={({ field }) => (
          <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
            <span>
              <span className="block font-medium text-fg">{t("service.enabled")}</span>
              <span className="type-caption text-fg-muted">{field.value ? t("service.enabledOn") : t("service.enabledOff")}</span>
            </span>
            <Switch
              checked={field.value}
              disabled={!canConfigure}
              onCheckedChange={field.onChange}
            />
          </label>
        )}
      />

      {enabled && (
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            id="service-rate"
            label={t("service.rate")}
            required
            error={fieldErrorText(errors.rate, t)}
          >
            <div className="flex items-center gap-2">
              <Input
                id="service-rate"
                dir="ltr"
                inputMode="decimal"
                autoComplete="off"
                className="w-32"
                placeholder="10"
                disabled={!canConfigure}
                isInvalid={Boolean(errors.rate)}
                {...form.register("rate")}
              />
              <Percent
                aria-hidden="true"
                className="size-4 text-fg-muted"
              />
            </div>
          </FormField>

          <Controller
            control={form.control}
            name="taxable"
            render={({ field }) => (
              <FormField
                id="service-taxable"
                label={t("service.taxable")}
                description={t("service.taxableHint")}
                required
                error={fieldErrorText(errors.taxable, t)}
              >
                <SegmentedControl
                  aria-label={t("service.taxable")}
                  dir={i18n.dir()}
                  value={field.value}
                  disabled={!canConfigure}
                  onValueChange={field.onChange}
                  options={[
                    { value: "yes", label: t("service.taxableYes") },
                    { value: "no", label: t("service.taxableNo") },
                  ]}
                />
              </FormField>
            )}
          />

          <Controller
            control={form.control}
            name="treatment"
            render={({ field }) => (
              <FormField
                id="service-treatment"
                label={t("service.treatment")}
                required
                error={fieldErrorText(errors.treatment, t)}
              >
                <SegmentedControl
                  aria-label={t("service.treatment")}
                  dir={i18n.dir()}
                  value={field.value}
                  disabled={!canConfigure}
                  onValueChange={field.onChange}
                  options={[
                    { value: "revenue", label: t("service.treatmentRevenue"), description: t("service.treatmentRevenueHint") },
                    { value: "staff_payable", label: t("service.treatmentStaff"), description: t("service.treatmentStaffHint") },
                  ]}
                />
              </FormField>
            )}
          />

          <Controller
            control={form.control}
            name="channels"
            render={({ field }) => (
              <FormField
                id="service-channels"
                label={t("service.channels")}
                required
                error={errors.channels?.message ? t(errors.channels.message) : undefined}
              >
                <CheckboxList
                  aria-label={t("service.channels")}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value)}
                  isInvalid={Boolean(errors.channels)}
                  options={TAX_CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`), disabled: !canConfigure }))}
                />
              </FormField>
            )}
          />
        </div>
      )}

      {canConfigure && (
        <div className="flex justify-end gap-2">
          {isDirty && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => form.reset(serviceFormValues(settings))}
            >
              {t("form.discard")}
            </Button>
          )}
          <Button
            type="submit"
            disabled={!isDirty || isSubmitting}
          >
            <Save
              aria-hidden="true"
              className="size-4"
            />
            {isSubmitting ? t("form.saving") : t("form.save")}
          </Button>
        </div>
      )}
    </form>
  );
}

/*
 * Pick items from the menu (search by name /
 * SKU); the list is sent whole.
 */
function ExemptItemsSheet({
  current,
  onOpenChange,
}: {
  current: { id: string; name: string }[];
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    picked,
    setPicked,
  ] =
    useState<Map<string, string>>(() => new Map(current.map((item) => [item.id, item.name])));

  const debounced =
    useDebouncedValue(search, 300);

  const items =
    useMenuItemSearch(debounced);

  const put =
    usePutExemptItems();

  const errorToast =
    useErrorToast();

  const results =
    items.data ?? [];

  const options =
    [
      ...results.map((item) => ({ id: item.id, name: item.name, hint: [item.category_name, item.sku].filter(Boolean).join(" · ") })),
      // picked earlier but not in this search: still shown, so it can be unticked
      ...[...picked.entries()].filter(([id]) => !results.some((item) => item.id === id)).map(([id, name]) => ({ id, name, hint: "" })),
    ];

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={t("service.exemptPickTitle")}
        description={t("service.exemptPickDescription")}
        closeLabel={t("form.cancel")}
      >
        <SheetBody className="space-y-3">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
            />
            <Input
              aria-label={t("service.exemptSearch")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("service.exemptSearch")}
              className="ps-9"
            />
          </div>
          {items.isPending ? (
            <Skeleton className="h-48 w-full" />
          ) : items.isError ? (
            <p className="type-caption text-danger">{t("service.menuError")}</p>
          ) : options.length === 0 ? (
            <p className="py-6 text-center type-caption text-fg-muted">{t("service.noItems")}</p>
          ) : (
            <CheckboxList
              aria-label={t("service.exemptPickTitle")}
              value={[...picked.keys()]}
              onValueChange={(ids) => {
                const next = new Map<string, string>();

                for (const id of ids) {
                  next.set(id, picked.get(id) ?? options.find((option) => option.id === id)?.name ?? "—");
                }

                setPicked(next);
              }}
              options={options.map((option) => ({ value: option.id, label: option.name, hint: option.hint || undefined }))}
            />
          )}
        </SheetBody>
        <SheetFooter>
          <p className="me-auto type-caption text-fg-muted">{t("service.exemptPicked", { count: picked.size })}</p>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            {t("form.cancel")}
          </Button>
          <Button
            disabled={put.isPending}
            onClick={() => {
              put
                .mutateAsync([...picked.keys()])
                .then(() => {
                  toast.success(t("service.exemptSaved"));
                  onOpenChange(false);
                })
                .catch(errorToast);
            }}
          >
            {put.isPending ? t("form.saving") : t("form.save")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export function ServicePanel({
  canConfigure,
}: {
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const settings =
    useTaxSettings();

  const put =
    usePutExemptItems();

  const errorToast =
    useErrorToast();

  const [
    picking,
    setPicking,
  ] =
    useState(false);

  if (settings.isPending || !settings.data) {
    return <Skeleton className="h-72 w-full" />;
  }

  const exempt =
    settings.data.exemptItems;

  return (
    <div className="space-y-4">
      <SectionCard
        title={t("service.title")}
        icon={<HandPlatter />}
      >
        <p className="mb-3 type-caption text-fg-muted">{t("service.intro")}</p>
        <ServiceForm
          key={settings.data.updatedAt ?? "new"}
          settings={settings.data}
          canConfigure={canConfigure}
        />
      </SectionCard>

      <SectionCard
        title={t("service.exemptTitle")}
        icon={<UtensilsCrossed />}
        actions={
          canConfigure ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPicking(true)}
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("service.exemptEdit")}
            </Button>
          ) : undefined
        }
      >
        <p className="mb-3 type-caption text-fg-muted">{t("service.exemptHint")}</p>
        {exempt.length === 0 ? (
          <p className="type-caption text-fg-muted">{t("service.exemptNone")}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {exempt.map((item) => (
              <li
                key={item.id}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-3 py-1 type-caption text-fg"
              >
                {item.name}
                {canConfigure && (
                  <button
                    type="button"
                    aria-label={t("service.exemptRemove", { name: item.name })}
                    disabled={put.isPending}
                    className="rounded-full p-0.5 text-fg-muted hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    onClick={() => {
                      put
                        .mutateAsync(exempt.filter((entry) => entry.id !== item.id).map((entry) => entry.id))
                        .then(() => toast.success(t("service.exemptRemoved", { name: item.name })))
                        .catch(errorToast);
                    }}
                  >
                    <X
                      aria-hidden="true"
                      className="size-3.5"
                    />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {picking && (
        <ExemptItemsSheet
          current={exempt}
          onOpenChange={setPicking}
        />
      )}
    </div>
  );
}
