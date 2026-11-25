import {
  useState,
} from "react";

import {
  ImageOff,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  mediaUrl,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  FileDropzone,
  FormField,
  InfoBanner,
  Input,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  apiMediaBase,
} from "../../lib/media-base";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  imageProblem,
  type Names,
} from "../menu/menu-common";

import {
  NamesFields,
  Section,
} from "../menu/menu-ui";

import {
  useMenuLanguages,
} from "../menu/use-menu-languages";

import {
  RCP,
  useSaveSpecCard,
  useSpecCard,
  useSpecPhoto,
  type RecipeDetail,
  type SpecCard,
  useUnitLabel,
} from "./recipes-common";

import {
  cardBody,
  instructionsOf,
  plainQty,
} from "./recipes-logic";

const TEXT_MAX = 4000;


function minutesOk(value: string): boolean {
  return !value.trim() || (/^\d+$/.test(value.trim()) && Number(value) <= 1440);
}

function CardForm({
  recipe,
  card,
  editable,
}: {
  recipe: RecipeDetail;
  card: SpecCard;
  editable: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const showError =
    useErrorToast();

  const languages =
    useMenuLanguages();

  const save =
    useSaveSpecCard();

  const photo =
    useSpecPhoto();

  const unit =
    useUnitLabel();

  const [
    instructions,
    setInstructions,
  ] =
    useState<Names>(() => instructionsOf(card));

  const [
    steps,
    setSteps,
  ] =
    useState<Names>(() => ({ ...(card.preparation_steps ?? {}) }) as Names);

  /*
   * The server keeps the steps once its card
   * carries the field.
   */
  const stepsConnected =
    card.preparation_steps !== undefined;

  const [
    vessel,
    setVessel,
  ] =
    useState(card.serving_vessel ?? "");

  const [
    prep,
    setPrep,
  ] =
    useState(card.prep_time_minutes === null ? "" : String(card.prep_time_minutes));

  const [
    cook,
    setCook,
  ] =
    useState(card.cook_time_minutes === null ? "" : String(card.cook_time_minutes));

  const [
    file,
    setFile,
  ] =
    useState<File | null>(null);

  const body =
    cardBody(card, { instructions, vessel, prep, cook, steps });

  const dirty =
    Object.keys(body).length > 0 || Boolean(file);

  const fileError =
    file ? imageProblem(file) : null;

  const timesOk =
    minutesOk(prep) && minutesOk(cook);

  const tooLong =
    [...Object.values(instructions), ...Object.values(steps)].some((text) => (text ?? "").length > TEXT_MAX);

  const photoUrl =
    mediaUrl(card.photo_url, apiMediaBase());

  const versionId =
    card.version_id;

  const submit =
    async () => {
      try {
        if (Object.keys(body).length) await save.mutateAsync({ id: recipe.id, versionId, body });
        if (file) await photo.mutateAsync({ id: recipe.id, versionId, file });

        setFile(null);
        toast.success(t("card.saved"));
      } catch (error) {
        showError(error);
      }
    };

  return (
    <div className="space-y-5">
      <LeavePageGuard when={dirty} />

      {!card.has_card && (
        <InfoBanner
          tone="info"
          title={t("card.empty")}
        />
      )}

      <Section
        title={t("card.photoTitle")}
        aside={
          editable && card.photo_url ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={photo.isPending}
              onClick={() => {
                void photo
                  .mutateAsync({ id: recipe.id, versionId, file: null })
                  .then(() => toast.success(t("card.photoRemoved")))
                  .catch(showError);
              }}
            >
              <Trash2
                aria-hidden="true"
                className="size-4"
              />
              {t("card.removePhoto")}
            </Button>
          ) : undefined
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {photoUrl ? (
            <img
              alt={t("card.photoAlt", { name: recipe.name })}
              src={photoUrl}
              className="aspect-video w-full rounded-card object-cover"
            />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-card bg-surface-muted text-fg-muted">
              <ImageOff
                aria-hidden="true"
                className="size-8"
              />
            </div>
          )}
          {editable && (
            <FormField
              id="card-photo"
              label={t("card.photo")}
              error={fileError ? t(`errors.${fileError.split(".").pop()}`) : undefined}
            >
              <FileDropzone
                id="card-photo"
                file={file}
                accept="image/png,image/jpeg,image/webp"
                onFileChange={setFile}
                title={t("card.dropPhoto")}
                hint={t("card.photoHint")}
                removeLabel={t("card.removeFile")}
              />
            </FormField>
          )}
        </div>
      </Section>

      <Section
        title={t("card.stepsTitle")}
        description={t("card.stepsHint")}
        aside={stepsConnected ? undefined : <Badge variant="neutral">{t("card.notConnected")}</Badge>}
      >
        <fieldset disabled={!editable || !stepsConnected}>
          <NamesFields
            id="card-steps"
            label={t("card.steps")}
            value={steps}
            languages={languages}
            max={TEXT_MAX}
            multiline
            optional
            onChange={setSteps}
          />
        </fieldset>
        {!stepsConnected && <p className="type-caption text-fg-secondary">{t("card.stepsPending")}</p>}
      </Section>

      <Section title={t("card.platingTitle")}>
        <fieldset disabled={!editable}>
          <NamesFields
          id="card-plating"
          label={t("card.plating")}
          value={instructions}
          languages={languages}
          max={TEXT_MAX}
          multiline
          optional
          error={tooLong ? t("errors.tooLong") : undefined}
          onChange={setInstructions}
          />
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            id="card-vessel"
            label={t("card.vessel")}
          >
            <Input
              id="card-vessel"
              maxLength={150}
              disabled={!editable}
              value={vessel}
              onChange={(event) => setVessel(event.target.value)}
            />
          </FormField>
          <FormField
            id="card-prep"
            label={t("card.prepTime")}
            error={minutesOk(prep) ? undefined : t("errors.minutes")}
          >
            <Input
              id="card-prep"
              inputMode="numeric"
              dir="ltr"
              disabled={!editable}
              value={prep}
              onChange={(event) => setPrep(event.target.value)}
            />
          </FormField>
          <FormField
            id="card-cook"
            label={t("card.cookTime")}
            error={minutesOk(cook) ? undefined : t("errors.minutes")}
          >
            <Input
              id="card-cook"
              inputMode="numeric"
              dir="ltr"
              disabled={!editable}
              value={cook}
              onChange={(event) => setCook(event.target.value)}
            />
          </FormField>
        </div>
        <dl className="grid gap-2 type-body-sm sm:grid-cols-3">
          <div>
            <dt className="text-fg-secondary">{t("card.totalTime")}</dt>
            <dd className="font-semibold text-fg">{card.total_time_minutes === null ? "—" : t("card.minutes", { count: card.total_time_minutes })}</dd>
          </div>
          <div>
            <dt className="text-fg-secondary">{t("version.yieldQty")}</dt>
            <dd className="font-semibold text-fg">{card.yield_qty ? `${plainQty(card.yield_qty)} ${unit(card.yield_uom_code)}` : "—"}</dd>
          </div>
          <div>
            <dt className="text-fg-secondary">{t("version.portion")}</dt>
            <dd className="font-semibold text-fg">
              {card.portion_size ? t("card.portionLine", { size: `${plainQty(card.portion_size)} ${unit(card.portion_uom_code)}`, min: plainQty(card.portion_min), max: plainQty(card.portion_max) }) : "—"}
            </dd>
          </div>
        </dl>
        <p className="type-caption text-fg-secondary">{t("card.portionFromRecipe")}</p>
      </Section>

      {editable && (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || Boolean(fileError) || !timesOk || tooLong || save.isPending || photo.isPending}
            onClick={() => {
              void submit();
            }}
          >
            {save.isPending || photo.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </div>
  );
}

/*
 * ==========================================
 * RECIPE — SPEC CARD (§12, v1.5 §3.7)
 * ==========================================
 *
 * What the kitchen sees while plating. No
 * approval: it is edited straight on the current
 * version (or the draft).
 */
export function RecipeCardTab({
  recipe,
}: {
  recipe: RecipeDetail;
}) {
  const canUpdate =
    useCan(RCP.update);

  const card =
    useSpecCard(recipe.id);

  if (card.isPending) return <Skeleton className="h-96 w-full" />;

  if (card.isError) {
    return (
      <QueryErrorState
        error={card.error}
        onRetry={() => {
          void card.refetch();
        }}
      />
    );
  }

  return (
    <CardForm
      key={`${card.data.version_id}-${card.data.updated_at ?? ""}-${card.data.photo_url ?? ""}`}
      recipe={recipe}
      card={card.data}
      editable={canUpdate && recipe.status !== "archived" && card.data.version_status !== "superseded"}
    />
  );
}
