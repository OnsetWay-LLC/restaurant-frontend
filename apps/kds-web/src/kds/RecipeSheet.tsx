import {
  useEffect,
  useState,
} from "react";

import {
  BookOpen,
  ChefHat,
  Clock,
  CookingPot,
  Minus,
  Plus,
  Search,
  UtensilsCrossed,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  EmptyState,
  IconButton,
  InfoBanner,
  Input,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
} from "@onsetway/ui";

import {
  listRecipeBook,
  loadRecipe,
  pickName,
  problemOf,
  scaleIngredients,
  stepsOf,
  type KitchenRecipe,
  type RecipeBookRow,
  type RecipeProblem,
} from "./kds-recipes";

const fmt = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage ?? "en", { maximumFractionDigits: 3 }).format(value);

/*
 * ==========================================
 * RECIPE SHEET
 * ==========================================
 *
 * Big, touch-friendly, readable from a step
 * away: photo, ingredients for N dishes,
 * numbered steps, plating, vessel, times,
 * portion.
 */
export function RecipeSheet({
  open,
  onOpenChange,
  title,
  load,
  count: initialCount,
  canChangeCount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;

  /*
   * Fetches the recipe; null = this dish has no
   * approved recipe.
   */
  load: () => Promise<KitchenRecipe | null>;
  count: number;
  canChangeCount: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "kds/kds",
    );

  const [
    state,
    setState,
  ] =
    useState<{ recipe: KitchenRecipe | null; problem: RecipeProblem } | null>(null);

  const [
    count,
    setCount,
  ] =
    useState(initialCount);

  /*
   * Mounted only while open (a new recipe = a
   * new sheet), so this loads once.
   */
  useEffect(() => {
    let stop = false;

    load()
      .then((recipe) => !stop && setState({ recipe, problem: recipe ? "none" : "notApproved" }))
      .catch((error: unknown) => {
        const kitchenProblem = (error as { kitchenProblem?: RecipeProblem }).kitchenProblem;

        if (!stop) setState({ recipe: null, problem: kitchenProblem ?? problemOf(error) });
      });

    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const language =
    i18n.resolvedLanguage ?? "ar";

  const recipe =
    state?.recipe ?? null;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        title={title}
        description={recipe ? t(recipe.type === "prep" ? "recipe.forBatches" : "recipe.forDishes", { count }) : undefined}
        closeLabel={t("dismiss")}
        size="lg"
      >
        <SheetBody className="space-y-6">
          {!state ? (
            <Skeleton className="h-96 rounded-card" />
          ) : !recipe ? (
            <EmptyState
              icon={
                <ChefHat
                  aria-hidden="true"
                  className="size-6"
                />
              }
              title={t(`recipe.problem.${state.problem}`)}
              description={t(`recipe.problem.${state.problem}Hint`)}
            />
          ) : (
            <RecipeBody
              recipe={recipe}
              count={count}
              language={language}
              onCount={canChangeCount ? setCount : undefined}
            />
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

function RecipeBody({
  recipe,
  count,
  language,
  onCount,
}: {
  recipe: KitchenRecipe;
  count: number;
  language: string;
  onCount?: (count: number) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "kds/kds",
    );

  const {
    t: tUnit,
  } =
    useTranslation(
      "restaurant/uom",
    );

  // Units come as codes (KG, PIECE); show them in the screen's language.
  const unitOf = (code: string) =>
    tUnit(`systemUnits.${code.toUpperCase()}.short`, { defaultValue: code.toLowerCase() });

  const lines =
    scaleIngredients(recipe, count);

  const steps =
    stepsOf(recipe, language);

  const plating =
    pickName(recipe.plating, language);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        {recipe.photoUrl ? (
          <img
            src={recipe.photoUrl}
            alt={t("recipe.photo")}
            className="aspect-square w-full rounded-card border border-border object-cover"
          />
        ) : (
          <div className="flex aspect-square w-full items-center justify-center rounded-card border border-dashed border-border text-fg-muted">
            <UtensilsCrossed
              aria-hidden="true"
              className="size-10"
            />
          </div>
        )}
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {recipe.prepMinutes !== null && (
              <Badge variant="neutral">
                <Clock
                  aria-hidden="true"
                  className="size-3.5"
                />
                {t("recipe.prep", { count: recipe.prepMinutes })}
              </Badge>
            )}
            {recipe.cookMinutes !== null && (
              <Badge variant="neutral">
                <CookingPot
                  aria-hidden="true"
                  className="size-3.5"
                />
                {t("recipe.cook", { count: recipe.cookMinutes })}
              </Badge>
            )}
            {recipe.versionNo !== null && <Badge variant="success">{t("recipe.version", { no: recipe.versionNo })}</Badge>}
          </div>
          {recipe.portion && (
            <p className="type-body text-fg">
              <span className="font-semibold">{t("recipe.portion")} </span>
              <bdi>{`${fmt(Number(recipe.portion.size))} ${unitOf(recipe.portion.unit)}`}</bdi>
              {recipe.portion.min && recipe.portion.max && (
                <span className="text-fg-secondary"> ({t("recipe.portionRange", { min: fmt(Number(recipe.portion.min)), max: fmt(Number(recipe.portion.max)) })})</span>
              )}
            </p>
          )}
          {recipe.vessel && (
            <p className="type-body text-fg">
              <span className="font-semibold">{t("recipe.vessel")} </span>
              <bdi>{recipe.vessel}</bdi>
            </p>
          )}
          {onCount && (
            <div className="flex items-center gap-3">
              <span className="type-body font-semibold text-fg">{recipe.type === "prep" ? t("recipe.howManyBatches") : t("recipe.howManyDishes")}</span>
              <IconButton
                size="md"
                variant="outline"
                aria-label={t("recipe.less")}
                icon={<Minus />}
                disabled={count <= 1}
                onClick={() => onCount(Math.max(1, count - 1))}
              />
              <span className="min-w-10 text-center type-section-title font-bold tabular-nums">{count}</span>
              <IconButton
                size="md"
                variant="outline"
                aria-label={t("recipe.more")}
                icon={<Plus />}
                onClick={() => onCount(count + 1)}
              />
            </div>
          )}
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="type-section-title font-semibold text-fg">{t("recipe.ingredients")}</h3>
        <ul className="divide-y divide-border rounded-card border border-border">
          {lines.map((line, index) => (
            <li
              key={`${line.name}-${index}`}
              className="flex items-baseline justify-between gap-4 px-4 py-3"
            >
              <span className="min-w-0 type-body-lg text-fg">
                <bdi className="font-semibold">{line.name}</bdi>
                {line.optional && <span className="ms-2 type-caption text-fg-secondary">({t("recipe.optional")})</span>}
                {line.notes && <span className="block type-caption text-fg-secondary">{line.notes}</span>}
              </span>
              <span
                className="shrink-0 type-section-title font-bold tabular-nums text-brand-primary"
              >
                {`${fmt(line.qty)} ${unitOf(line.unit)}`}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="type-section-title font-semibold text-fg">{t("recipe.steps")}</h3>
        {steps.length > 0 ? (
          <ol className="space-y-3">
            {steps.map((step, index) => (
              <li
                key={index}
                className="flex gap-3"
              >
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-primary type-body font-bold text-white">{index + 1}</span>
                <span className="pt-1 type-body-lg text-fg">{step}</span>
              </li>
            ))}
          </ol>
        ) : (
          <InfoBanner
            tone="neutral"
            title={t("recipe.noSteps")}
            description={t("recipe.noStepsHint")}
          />
        )}
      </section>

      {plating && (
        <section className="space-y-3">
          <h3 className="type-section-title font-semibold text-fg">{t("recipe.plating")}</h3>
          <p className="whitespace-pre-line type-body-lg text-fg">{plating}</p>
        </section>
      )}
    </>
  );
}

/*
 * ==========================================
 * RECIPE BOOK (a kitchen view)
 * ==========================================
 *
 * Every approved recipe for the branch on
 * screen (its own copy replaces the head
 * office one), searchable, dishes and prep
 * apart; opens the same sheet for 1 dish /
 * batch, the count can change.
 */
export function RecipeBook({
  branchId,
}: {
  branchId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "kds/kds",
    );

  const [
    rows,
    setRows,
  ] =
    useState<RecipeBookRow[] | null>(null);

  const [
    problem,
    setProblem,
  ] =
    useState<RecipeProblem>("none");

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    kind,
    setKind,
  ] =
    useState<"all" | "menu" | "prep">("all");

  const [
    open,
    setOpen,
  ] =
    useState<RecipeBookRow | null>(null);

  /*
   * Keyed by branch where it's used, so a new
   * branch starts from a fresh state.
   */
  useEffect(() => {
    let stop = false;

    listRecipeBook(branchId)
      .then((list) => !stop && setRows(list))
      .catch((error: unknown) => {
        if (!stop) {
          setRows([]);
          setProblem(problemOf(error));
        }
      });

    return () => {
      stop = true;
    };
  }, [branchId]);

  const language =
    i18n.resolvedLanguage ?? "ar";

  const term =
    search.trim().toLowerCase();

  const shown =
    (rows ?? []).filter(
      (row) =>
        (kind === "all" || row.type === kind) &&
        (!term || [row.name, row.forName ?? "", ...Object.values(row.names ?? {}).map((value) => value ?? "")].some((value) => value.toLowerCase().includes(term))),
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
          />
          <Input
            aria-label={t("recipe.search")}
            placeholder={t("recipe.search")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="ps-9"
          />
        </div>
        <div
          role="group"
          aria-label={t("recipe.kind")}
          className="flex gap-2"
        >
          {(["all", "menu", "prep"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
              className={`h-10 rounded-button border px-4 type-body-sm font-semibold transition-colors ${kind === value ? "border-brand-primary bg-brand-soft text-brand-secondary" : "border-border text-fg-secondary hover:bg-surface-muted"}`}
            >
              {t(`recipe.kinds.${value}`)}
            </button>
          ))}
        </div>
      </div>

      {rows === null ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton
              key={index}
              className="h-24 rounded-card"
            />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-12">
          <EmptyState
            icon={
              <BookOpen
                aria-hidden="true"
                className="size-6"
              />
            }
            title={problem !== "none" ? t(`recipe.problem.${problem}`) : t("recipe.bookEmpty")}
            description={problem !== "none" ? t(`recipe.problem.${problem}Hint`) : t("recipe.bookEmptyHint")}
          />
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => setOpen(row)}
                className="flex w-full items-start gap-3 rounded-card border border-border bg-surface p-4 text-start transition-colors hover:border-brand-primary hover:bg-brand-soft"
              >
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-card bg-brand-soft text-brand-primary">
                  {row.type === "prep" ? (
                    <CookingPot
                      aria-hidden="true"
                      className="size-5"
                    />
                  ) : (
                    <ChefHat
                      aria-hidden="true"
                      className="size-5"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate type-body-lg font-semibold text-fg">{pickName(row.names, language, row.name)}</span>
                  <span className="block truncate type-caption text-fg-secondary">
                    {t(`recipe.kinds.${row.type}`)}
                    {row.branchName ? ` · ${row.branchName}` : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <RecipeSheet
          open
          onOpenChange={(next) => !next && setOpen(null)}
          title={pickName(open.names, language, open.name)}
          load={() => loadRecipe(open.id)}
          count={1}
          canChangeCount
        />
      )}
    </div>
  );
}
