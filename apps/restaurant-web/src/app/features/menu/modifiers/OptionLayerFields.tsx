import {
  ImagePlus,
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
  IngredientIcon,
  isLayerArt,
  mediaUrl,
  type BuilderKind,
} from "@onsetway/menu-renderer";

import {
  Combobox,
  FormField,
  IconButton,
  Select,
  toast,
} from "@onsetway/ui";

import {
  apiMediaBase,
} from "../../../lib/media-base";

import {
  ingredientForArt,
  LAYER_COUNTS,
  LAYER_IMAGE_TYPES,
  layerChoices,
  layerImageProblem,
  useLayerImage,
  type OptionValues,
} from "./modifiers";

/*
 * ==========================================
 * ONE OPTION'S LAYER (M1 v2.1 §3.5)
 * ==========================================
 *
 * What the option adds to a build-your-order
 * dish: a drawing from the library (picked by
 * the ingredient's name, never its key), how
 * many times it repeats, and an optional
 * cut-out picture. The picture uploads at once
 * and only for a saved option (it needs the
 * option's id).
 */
export function OptionLayerFields({
  option,
  kind,
  onChange,
}: {
  option: OptionValues;
  kind: BuilderKind;
  onChange: (patch: Partial<OptionValues>) => void;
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

  const showError =
    useErrorToast();

  const image =
    useLayerImage();

  const current =
    ingredientForArt(option.layerArt, kind);

  const choices =
    layerChoices(kind);

  /*
   * A drawing from another dish kind stays
   * listed, so it can still be seen and kept.
   */
  const listed =
    current && !choices.includes(current) ? [current, ...choices] : choices;

  const nameOf =
    (key: string) => tBranding(`builder.ingredients.${key}`);

  const picture =
    mediaUrl(option.layerImageUrl, apiMediaBase());

  const send =
    async (file: File | null) => {
      if (!option.id) return;

      try {
        const group = await image.mutateAsync({ optionId: option.id, file });
        const saved = group.options.find((row) => row.id === option.id);

        onChange({ layerImageUrl: saved?.layer_image_url ?? null });
        toast.success(t(file ? "modifiers.layer.imageSaved" : "modifiers.layer.imageRemoved"));
      } catch (error) {
        showError(error);
      }
    };

  return (
    <div className="grid gap-3 rounded-card bg-surface-muted p-3 sm:grid-cols-[3rem_minmax(0,1fr)_8rem]">
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-1 ring-black/5"
      >
        {picture ? (
          <img
            alt=""
            src={picture}
            className="size-full object-contain"
          />
        ) : isLayerArt(option.layerArt) ? (
          <IngredientIcon art={option.layerArt} />
        ) : null}
      </span>

      <FormField
        id={`layer-art-${option.key}`}
        label={t("modifiers.layer.drawing")}
        className="gap-1"
      >
        <Combobox
          id={`layer-art-${option.key}`}
          aria-label={t("modifiers.layer.drawing")}
          value={current?.key ?? (option.layerArt ? "unknown" : "none")}
          emptyLabel={t("modifiers.layer.noMatch")}
          onValueChange={(key) => {
            const picked = listed.find((ingredient) => ingredient.key === key);

            onChange(picked ? { layerArt: picked.art, layerCount: option.layerCount || String(picked.count ?? 1) } : { layerArt: "" });
          }}
          options={[
            { value: "none", label: t("modifiers.layer.none") },
            ...(option.layerArt && !current ? [{ value: "unknown", label: t("modifiers.layer.unknown"), disabled: true }] : []),
            ...listed.map((ingredient) => ({ value: ingredient.key, label: nameOf(ingredient.key), group: tBranding(`builder.groups.${ingredient.kind}_${ingredient.group}`) })),
          ]}
        />
      </FormField>

      <FormField
        id={`layer-count-${option.key}`}
        label={t("modifiers.layer.count")}
        className="gap-1"
      >
        <Select
          aria-label={t("modifiers.layer.count")}
          dir={i18n.dir()}
          value={option.layerCount || "none"}
          onValueChange={(count) => onChange({ layerCount: count === "none" ? "" : count })}
          options={[{ value: "none", label: t("modifiers.layer.countNone") }, ...LAYER_COUNTS.map((count) => ({ value: count, label: t("modifiers.layer.times", { count: Number(count) }) }))]}
        />
      </FormField>

      <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
        {option.id ? (
          <>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-border bg-surface px-3 py-1.5 type-body-sm text-fg focus-within:ring-2 focus-within:ring-focus-ring">
              <ImagePlus
                aria-hidden="true"
                className="size-4"
              />
              {image.isPending ? t("shared.saving") : t(picture ? "modifiers.layer.replaceImage" : "modifiers.layer.addImage")}
              <input
                type="file"
                className="sr-only"
                accept={LAYER_IMAGE_TYPES.join(",")}
                disabled={image.isPending}
                onChange={(event) => {
                  const file = event.target.files?.[0];

                  event.target.value = "";

                  if (!file) return;

                  const problem = layerImageProblem(file);

                  if (problem) {
                    toast.error(t(problem));

                    return;
                  }

                  void send(file);
                }}
              />
            </label>
            {picture && (
              <IconButton
                type="button"
                variant="ghost"
                aria-label={t("modifiers.layer.removeImage")}
                icon={<Trash2 />}
                disabled={image.isPending}
                onClick={() => {
                  void send(null);
                }}
              />
            )}
            <span className="type-caption text-fg-secondary">{t("modifiers.layer.imageHint")}</span>
          </>
        ) : (
          <span className="type-caption text-fg-secondary">{t("modifiers.layer.saveFirst")}</span>
        )}
      </div>
    </div>
  );
}
