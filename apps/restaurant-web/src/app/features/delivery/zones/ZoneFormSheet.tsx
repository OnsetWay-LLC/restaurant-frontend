import {
  lazy,
  Suspense,
  useState,
} from "react";

import {
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Undo2,
  X,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SegmentedControl,
  SelectableCardGroup,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  useServerForm,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  tierErrors,
  toZoneBody,
  zoneFormSchema,
  zoneFormValues,
  type ZoneFormValues,
} from "../delivery-logic";

import {
  useSaveZone,
} from "../delivery.queries";

import {
  ZONE_TYPES,
  type Zone,
} from "../delivery.types";

import type {
  MapPalette,
} from "./use-map-palette";

const ZoneMap = lazy(() => import("./ZoneMap"));

/*
 * ==========================================
 * ADD / EDIT A DELIVERY ZONE (DLV §3)
 * ==========================================
 *
 * - polygon: drawn on the map (click the
 *   points, close on the first one), points
 *   can be moved afterwards
 * - radius: a circle around the branch (the
 *   branch's location must be saved)
 * - named areas: a list of neighbourhood
 *   names (matching ignores diacritics and
 *   the forms of alef / ta marbuta / ya)
 *
 * Fee: fixed, or tiers by order amount
 * ("below 10 → 2, 10 and above → free").
 * The type never changes after creation.
 * Overlaps with another zone of the branch
 * are refused, naming that zone.
 */
export function ZoneFormSheet({
  zone,
  branchId,
  branchName,
  branchPoint,
  currency,
  others,
  palette,
  color,
  onOpenChange,
}: {
  zone: Zone | null;
  branchId: string;
  branchName: string;
  branchPoint: [number, number] | null;
  currency: string;
  others: Zone[];
  palette: MapPalette;
  color: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const save =
    useSaveZone(zone?.id ?? null);

  const [
    drawMode,
    setDrawMode,
  ] =
    useState<"idle" | "draw" | "edit">("idle");

  const [
    areaText,
    setAreaText,
  ] =
    useState("");

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ZoneFormValues>({
      schema: zoneFormSchema,
      defaultValues: zoneFormValues(zone),
      fieldCodes: {
        DLV_INVALID_GEOMETRY: "polygon",
        DLV_RADIUS_REQUIRED: "radiusKm",
        DLV_AREAS_REQUIRED: "areas",
        DLV_INVALID_FEE_TIERS: "tiers",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({ control: form.control }) as ZoneFormValues;

  const tiers =
    useFieldArray({ control: form.control, name: "tiers" });

  const shownTierErrors =
    form.formState.isSubmitted ? tierErrors(values.tiers ?? []) : [];

  const tierError =
    (index: number, field: "upTo" | "fee") => shownTierErrors.find((entry) => entry.index === index && entry.field === field);

  const radiusM =
    Math.round(Number((values.radiusKm || "0").replace(",", ".")) * 1000) || null;

  const addArea =
    () => {
      const names = areaText.split(/[,،\n]/).map((name) => name.trim()).filter(Boolean);

      if (names.length === 0) {
        return;
      }

      form.setValue("areas", [...new Set([...(values.areas ?? []), ...names])], { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
      setAreaText("");
    };

  const onSubmit =
    submit(async (form_) => {
      const saved = await save.mutateAsync(toZoneBody(form_, branchId, Boolean(zone)));

      toast.success(zone ? t("zones.form.updated", { name: saved.name }) : t("zones.form.created", { name: saved.name }));
      onOpenChange(false);
    });

  const mapZones =
    others.map((other) => ({ id: other.id, name: other.name, color: palette.zones[0]!, polygon: other.polygon, center: other.center, radiusM: other.radiusM, dimmed: true }));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={zone ? t("zones.form.editTitle", { name: zone.name }) : t("zones.form.newTitle", { branch: branchName })}
      description={t("zones.form.description")}
      submitLabel={zone ? t("common.save") : t("zones.form.create")}
      submitDisabled={(Boolean(zone) && !isDirty) || drawMode === "draw"}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      <FormField
        id="zone-name"
        label={t("zones.fields.name")}
        required
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="zone-name"
          autoComplete="off"
          maxLength={100}
          placeholder={t("zones.fields.namePlaceholder")}
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="type"
        render={({ field }) => (
          <FormField
            id="zone-type"
            label={t("zones.fields.type")}
            description={zone ? t("zones.fields.typeLocked") : undefined}
          >
            <SelectableCardGroup
              aria-label={t("zones.fields.type")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(value) => !zone && field.onChange(value)}
              options={ZONE_TYPES.map((type) => ({
                value: type,
                title: t(`zones.type.${type}.title`),
                description: t(`zones.type.${type}.description`),
                disabled: (Boolean(zone) && type !== field.value) || (type === "radius" && !branchPoint && !zone),
              }))}
            />
          </FormField>
        )}
      />

      {values.type === "radius" && !branchPoint && (
        <InfoBanner
          tone="warning"
          icon={<MapPin />}
          title={t("zones.noLocation")}
          description={t("zones.noLocationHint")}
        />
      )}

      {values.type === "polygon" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={drawMode === "draw" ? "primary" : "outline"}
              onClick={() => setDrawMode(drawMode === "draw" ? "idle" : "draw")}
            >
              {drawMode === "draw" ? <X className="size-4" /> : <Pencil className="size-4" />}
              {drawMode === "draw" ? t("zones.draw.stop") : values.polygon.length ? t("zones.draw.redraw") : t("zones.draw.start")}
            </Button>
            {values.polygon.length >= 3 && drawMode !== "draw" && (
              <Button
                type="button"
                size="sm"
                variant={drawMode === "edit" ? "primary" : "outline"}
                onClick={() => setDrawMode(drawMode === "edit" ? "idle" : "edit")}
              >
                <MapPin className="size-4" />
                {drawMode === "edit" ? t("zones.draw.doneEditing") : t("zones.draw.movePoints")}
              </Button>
            )}
            {zone?.polygon && drawMode === "idle" && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => form.setValue("polygon", zone.polygon ?? [], { shouldDirty: true })}
              >
                <Undo2 className="size-4" />
                {t("zones.draw.reset")}
              </Button>
            )}
            <span className="type-caption text-fg-muted">{drawMode === "draw" ? t("zones.draw.drawHint") : drawMode === "edit" ? t("zones.draw.editHint") : t("zones.draw.points", { count: values.polygon.length })}</span>
          </div>
          <Suspense fallback={<Skeleton className="h-80 w-full" />}>
            <ZoneMap
              branch={branchPoint}
              branchLabel={branchName}
              zones={mapZones}
              editing={{ type: "polygon", polygon: values.polygon, radiusM: null, color }}
              drawMode={drawMode}
              pins={palette}
              onPolygonChange={(points) => form.setValue("polygon", points, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })}
              onDrawEnd={() => setDrawMode("idle")}
            />
          </Suspense>
          {errors.polygon?.message && <p className="type-caption text-danger">{errors.polygon.type === "server" ? errors.polygon.message : t(errors.polygon.message)}</p>}
        </div>
      )}

      {values.type === "radius" && branchPoint && (
        <div className="space-y-2">
          <FormField
            id="zone-radius"
            label={t("zones.fields.radius")}
            description={t("zones.fields.radiusHint")}
            required
            error={fieldErrorText(errors.radiusKm, t)}
          >
            <Input
              id="zone-radius"
              dir="ltr"
              inputMode="decimal"
              className="w-28"
              isInvalid={Boolean(errors.radiusKm)}
              {...form.register("radiusKm")}
            />
          </FormField>
          <Suspense fallback={<Skeleton className="h-72 w-full" />}>
            <ZoneMap
              branch={branchPoint}
              branchLabel={branchName}
              zones={mapZones}
              editing={{ type: "radius", polygon: [], radiusM, color }}
              pins={palette}
              className="h-72"
            />
          </Suspense>
        </div>
      )}

      {values.type === "named_area" && (
        <FormField
          id="zone-areas"
          label={t("zones.fields.areas")}
          description={t("zones.fields.areasHint")}
          required
          error={errors.areas?.message ? t(errors.areas.message) : undefined}
        >
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input
                id="zone-areas"
                autoComplete="off"
                value={areaText}
                placeholder={t("zones.fields.areasPlaceholder")}
                isInvalid={Boolean(errors.areas)}
                onChange={(event) => setAreaText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addArea();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={addArea}
              >
                <Plus className="size-4" />
                {t("zones.fields.addArea")}
              </Button>
            </div>
            {(values.areas ?? []).length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {values.areas.map((name) => (
                  <li
                    key={name}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-3 py-1 type-caption text-fg"
                  >
                    {name}
                    <button
                      type="button"
                      aria-label={t("zones.fields.removeArea", { name })}
                      className="rounded-full p-0.5 text-fg-muted hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                      onClick={() => form.setValue("areas", values.areas.filter((area) => area !== name), { shouldDirty: true })}
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </FormField>
      )}

      <Controller
        control={form.control}
        name="feeMode"
        render={({ field }) => (
          <FormField
            id="zone-fee-mode"
            label={t("zones.fields.fee")}
          >
            <SegmentedControl
              aria-label={t("zones.fields.fee")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={[
                { value: "fixed", label: t("zones.fee.fixed") },
                { value: "tiered", label: t("zones.fee.tiered") },
              ]}
            />
          </FormField>
        )}
      />

      {values.feeMode === "fixed" ? (
        <FormField
          id="zone-base-fee"
          label={t("zones.fields.baseFee", { currency })}
          required
          error={fieldErrorText(errors.baseFee, t)}
        >
          <Input
            id="zone-base-fee"
            dir="ltr"
            inputMode="decimal"
            className="w-32"
            isInvalid={Boolean(errors.baseFee)}
            {...form.register("baseFee")}
          />
        </FormField>
      ) : (
        <fieldset className="space-y-2 rounded-card border border-border p-3">
          <legend className="px-1 type-label font-medium text-fg">{t("zones.fee.tiersTitle", { currency })}</legend>
          <p className="type-caption text-fg-muted">{t("zones.fee.tiersHint")}</p>
          {tiers.fields.map((tier, index) => {
            const last = index === tiers.fields.length - 1;
            const previous = index === 0 ? "0" : values.tiers?.[index - 1]?.upTo || "…";

            return (
              <div
                key={tier.id}
                className="flex flex-wrap items-center gap-2 type-body-sm"
              >
                <span className="w-40 text-fg-secondary">
                  {last ? t("zones.fee.andAbove", { amount: previous }) : index === 0 ? t("zones.fee.below") : t("zones.fee.fromBelow", { amount: previous })}
                </span>
                {!last && (
                  <Input
                    aria-label={t("zones.fee.limit", { n: index + 1 })}
                    dir="ltr"
                    inputMode="decimal"
                    className="w-24"
                    isInvalid={Boolean(tierError(index, "upTo"))}
                    {...form.register(`tiers.${index}.upTo` as const)}
                  />
                )}
                <span className="text-fg-muted">{t("zones.fee.arrow")}</span>
                <Input
                  aria-label={t("zones.fee.feeFor", { n: index + 1 })}
                  dir="ltr"
                  inputMode="decimal"
                  className="w-24"
                  isInvalid={Boolean(tierError(index, "fee"))}
                  {...form.register(`tiers.${index}.fee` as const)}
                />
                <span className="type-caption text-fg-muted">{currency}</span>
                {tiers.fields.length > 2 && (
                  <IconButton
                    aria-label={t("zones.fee.removeTier", { n: index + 1 })}
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 />}
                    onClick={() => tiers.remove(index)}
                  />
                )}
              </div>
            );
          })}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => tiers.insert(tiers.fields.length - 1, { upTo: "", fee: "" })}
          >
            <Plus className="size-4" />
            {t("zones.fee.addTier")}
          </Button>
          {(errors.tiers?.message || shownTierErrors.length > 0) && (
            <p className="type-caption text-danger">{t(shownTierErrors[0]?.key ?? errors.tiers?.message ?? "zones.form.errors.tiers")}</p>
          )}
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          id="zone-min"
          label={t("zones.fields.minOrder", { currency })}
          error={fieldErrorText(errors.minOrder, t)}
        >
          <Input
            id="zone-min"
            dir="ltr"
            inputMode="decimal"
            isInvalid={Boolean(errors.minOrder)}
            {...form.register("minOrder")}
          />
        </FormField>
        <FormField
          id="zone-eta"
          label={t("zones.fields.eta")}
          error={fieldErrorText(errors.eta, t)}
        >
          <Input
            id="zone-eta"
            dir="ltr"
            inputMode="numeric"
            isInvalid={Boolean(errors.eta)}
            {...form.register("eta")}
          />
        </FormField>
        <FormField
          id="zone-priority"
          label={t("zones.fields.priority")}
          description={t("zones.fields.priorityHint")}
          error={fieldErrorText(errors.priority, t)}
        >
          <Input
            id="zone-priority"
            dir="ltr"
            inputMode="numeric"
            isInvalid={Boolean(errors.priority)}
            {...form.register("priority")}
          />
        </FormField>
      </div>

      {zone && (
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
              <span>
                <span className="block font-medium text-fg">{t("zones.fields.active")}</span>
                <span className="type-caption text-fg-muted">{field.value ? t("zones.fields.activeOn") : t("zones.fields.activeOff")}</span>
              </span>
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </label>
          )}
        />
      )}
    </FormSheet>
  );
}
