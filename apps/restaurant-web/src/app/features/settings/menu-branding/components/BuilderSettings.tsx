import {
  useCallback,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Beef,
  Blend,
  CakeSlice,
  Check,
  Coffee,
  CookingPot,
  CupSoda,
  Disc3,
  EggFried,
  Grid3x3,
  Hamburger,
  IceCreamBowl,
  Layers,
  Layers2,
  Pizza,
  Popcorn,
  Salad,
  Sandwich,
  Utensils,
  Wheat,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  BUILDER_GROUPS,
  BUILDER_KINDS,
  BuilderDemo,
  cleanPrice,
  defaultSetup,
  groupLimit,
  IngredientIcon,
  ingredientsOf,
  priceOf,
} from "@onsetway/menu-renderer";

import type {
  BuilderGroup,
  BuilderKind,
  BuilderSetup,
  Ingredient,
} from "@onsetway/menu-renderer";

import {
  ChoiceChip,
  Input,
  Stepper,
  Switch,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

/*
 * ==========================================
 * "BUILD YOUR ORDER" — THE OWNER'S CHOICE
 * ==========================================
 *
 * Whether guests can build dishes at all,
 * which kinds (18: burger, pizza, wrap, pasta,
 * manakish, crepe, coffee…), and for each: the
 * ingredients offered, their prices, and how
 * many the guest picks in every group (at
 * least / at most). A live demo plays the
 * chosen kind exactly as the guest will see
 * it. A group that must be chosen always
 * keeps one ingredient.
 */
const KIND_ICONS: Record<BuilderKind, ReactNode> = {
  burger: <Hamburger />,
  pizza: <Pizza />,
  sandwich: <Sandwich />,
  bowl: <Salad />,
  drink: <CupSoda />,
  dessert: <IceCreamBowl />,
  wrap: <Layers2 />,
  hotdog: <Beef />,
  pasta: <CookingPot />,
  manakish: <Wheat />,
  crepe: <Disc3 />,
  waffle: <Grid3x3 />,
  pancake: <CakeSlice />,
  fries: <Popcorn />,
  omelette: <EggFried />,
  tacos: <Utensils />,
  smoothie: <Blend />,
  coffee: <Coffee />,
};

/*
 * The price as typed; saved when the field is
 * left (an unreadable price goes back).
 */
function PriceField({ value, currency, label, disabled, onCommit }: { value: string; currency: string; label: string; disabled: boolean; onCommit: (price: string) => void }) {
  const shown = String(Number(value));
  const [text, setText] = useState<string | null>(null);

  const commit = () => {
    const price = text === null ? null : cleanPrice(text);

    if (price !== null && price !== value) {
      onCommit(price);
    }

    setText(null);
  };

  return (
    <label className="flex items-center gap-1.5 px-2 pb-2">
      <span className="type-caption text-fg-muted">+</span>
      <Input
        size="sm"
        dir="ltr"
        inputMode="decimal"
        aria-label={label}
        disabled={disabled}
        value={text ?? shown}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        className="h-7 min-w-0 flex-1 text-center tabular-nums"
      />
      <span className="type-caption text-fg-muted">{currency}</span>
    </label>
  );
}

export function BuilderSettings() {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit, languages, currency } = useBrandingPage();
  const digital = branding.digital;
  const kinds = BUILDER_KINDS.filter((kind) => digital.builders[kind]);
  const [open, setOpen] = useState<BuilderKind | null>(null);
  const current = open && digital.builders[open] ? open : (kinds[0] ?? null);
  const setup = current ? digital.builders[current] : undefined;
  const language = languages.includes(i18n.language) ? i18n.language : (languages[0] ?? "en");

  const nameOf = useCallback((ingredient: Ingredient) => t(`builder.ingredients.${ingredient.key}`), [t]);
  const groupName = useCallback((group: BuilderGroup, kind: BuilderKind) => t(`builder.groups.${kind}_${group.id}`), [t]);

  const setBuilders = (change: (builders: typeof digital.builders) => typeof digital.builders) =>
    update((value) => ({ ...value, digital: { ...value.digital, builders: change(value.digital.builders) } }));

  const setKind = (kind: BuilderKind, change: (setup: BuilderSetup) => BuilderSetup) =>
    setBuilders((builders) => (builders[kind] ? { ...builders, [kind]: change(builders[kind]) } : builders));

  const toggleKind = (kind: BuilderKind) =>
    setBuilders((builders) => {
      const next = { ...builders };

      if (next[kind]) {
        delete next[kind];
      } else {
        next[kind] = defaultSetup(kind);
        setOpen(kind);
      }

      return next;
    });

  const toggleIngredient = (kind: BuilderKind, ingredient: Ingredient) =>
    setKind(kind, (value) => ({
      ...value,
      offered: value.offered.includes(ingredient.key) ? value.offered.filter((key) => key !== ingredient.key) : [...value.offered, ingredient.key],
    }));

  const setPrice = (kind: BuilderKind, ingredient: Ingredient, price: string) =>
    setKind(kind, (value) => {
      const prices = { ...value.prices };

      if (price === ingredient.price) {
        delete prices[ingredient.key];
      } else {
        prices[ingredient.key] = price;
      }

      return { ...value, prices };
    });

  const setLimit = (kind: BuilderKind, group: BuilderGroup, limit: { min: number; max: number }) =>
    setKind(kind, (value) => ({ ...value, limits: { ...value.limits, [group.id]: limit } }));

  return (
    <section className="@container space-y-4 border-t border-border pt-5">
      <div className="flex flex-wrap items-start gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4">
          <Layers />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="type-label font-semibold text-fg">{t("motion.builder.title")}</h3>
          <p className="type-caption text-fg-muted">{t("motion.builder.hint")}</p>
        </div>
        <label className="flex items-center gap-2 type-body-sm text-fg-secondary">
          <Switch checked={digital.builder} onCheckedChange={(on) => update((value) => ({ ...value, digital: { ...value.digital, builder: on } }))} disabled={!canEdit} />
          {t("motion.builder.on")}
        </label>
      </div>

      {digital.builder && (
        <>
          <div className="space-y-2">
            <p className="type-body-sm font-semibold text-fg">{t("motion.builder.kinds")}</p>
            <p className="type-caption text-fg-muted">{t("motion.builder.kindsHint")}</p>
            <div className="grid grid-cols-2 gap-2 @md:grid-cols-3">
              {BUILDER_KINDS.map((kind) => {
                const on = Boolean(digital.builders[kind]);

                return (
                  <button
                    key={kind}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={!canEdit}
                    onClick={() => toggleKind(kind)}
                    className={`relative flex items-center gap-2.5 rounded-card border p-3 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${
                      on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:border-brand-primary/40"
                    }`}
                  >
                    <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-full [&>svg]:size-4.5 ${on ? "bg-brand-primary text-white" : "bg-surface-muted text-fg-secondary"}`}>
                      {KIND_ICONS[kind]}
                    </span>
                    <span className="type-label font-semibold text-fg">{t(`builder.kinds.${kind}`)}</span>
                    {on && (
                      <span aria-hidden="true" className="absolute end-2 top-2 flex size-5 animate-check-pop items-center justify-center rounded-full bg-brand-primary text-white motion-reduce:animate-none">
                        <Check className="size-3" strokeWidth={3.5} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {current && setup ? (
            <div className="space-y-3">
              {kinds.length > 1 && (
                <div role="tablist" aria-label={t("motion.builder.kinds")} className="flex flex-wrap gap-1.5">
                  {kinds.map((kind) => (
                    <ChoiceChip key={kind} role="tab" aria-selected={kind === current} selected={kind === current} icon={KIND_ICONS[kind]} onClick={() => setOpen(kind)}>
                      {t(`builder.kinds.${kind}`)}
                    </ChoiceChip>
                  ))}
                </div>
              )}

              <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_16rem]">
                <div className="min-w-0 space-y-3">
                  <div>
                    <p className="type-body-sm font-semibold text-fg">{t("motion.builder.ingredients", { kind: t(`builder.kinds.${current}`) })}</p>
                    <p className="type-caption text-fg-muted">{t("motion.builder.ingredientsHint")}</p>
                  </div>
                  {BUILDER_GROUPS[current].map((group) => {
                    const all = ingredientsOf(current).filter((ingredient) => ingredient.group === group.id);
                    const offered = all.filter((ingredient) => setup.offered.includes(ingredient.key));
                    const limit = groupLimit(current, group, setup);
                    const name = t(`builder.groups.${current}_${group.id}`);
                    const floor = group.min > 0 ? 1 : 0;

                    return (
                      <div key={group.id} className="space-y-2 rounded-card border border-border bg-surface p-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                          <p className="min-w-0 flex-1 type-label font-semibold text-fg">
                            {name}
                            {limit.min > 0 && <span className="ms-1.5 rounded-full bg-brand-soft px-2 py-0.5 type-caption font-semibold text-brand-primary">{t("motion.builder.required")}</span>}
                            <span className="ms-1.5 type-caption font-normal text-fg-muted">· {t("motion.builder.offeredCount", { count: offered.length, total: all.length })}</span>
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 type-caption text-fg-secondary">
                            <span>{t("motion.builder.guestPicks")}</span>
                            <Stepper
                              aria-label={t("motion.builder.atLeast", { group: name })}
                              decreaseLabel={t("motion.builder.less")}
                              increaseLabel={t("motion.builder.more")}
                              min={floor}
                              max={limit.max}
                              value={limit.min}
                              disabled={!canEdit || !offered.length}
                              onValueChange={(min) => setLimit(current, group, { min, max: limit.max })}
                            />
                            <span>{t("motion.builder.to")}</span>
                            <Stepper
                              aria-label={t("motion.builder.atMost", { group: name })}
                              decreaseLabel={t("motion.builder.less")}
                              increaseLabel={t("motion.builder.more")}
                              min={Math.max(limit.min, 1)}
                              max={Math.max(offered.length, 1)}
                              value={limit.max}
                              disabled={!canEdit || !offered.length}
                              onValueChange={(max) => setLimit(current, group, { min: limit.min, max })}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
                          {all.map((ingredient) => {
                            const on = setup.offered.includes(ingredient.key);
                            const last = on && limit.min > 0 && offered.length <= 1;
                            const ingredientName = nameOf(ingredient);

                            return (
                              <div key={ingredient.key} className={`rounded-card border transition-colors ${on ? "border-brand-primary bg-brand-soft" : "border-border bg-surface-muted/40"}`}>
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={on}
                                  disabled={!canEdit || last}
                                  title={last ? t("motion.builder.lastRequired") : undefined}
                                  onClick={() => toggleIngredient(current, ingredient)}
                                  className="flex w-full items-center gap-2 rounded-card p-2 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed"
                                >
                                  <span className={`relative flex size-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-black/5 transition ${on ? "" : "opacity-60 grayscale"}`}>
                                    <span className="flex scale-[0.72] items-center justify-center overflow-hidden">
                                      <IngredientIcon art={ingredient.art} />
                                    </span>
                                    {on && (
                                      <span aria-hidden="true" className="absolute -end-1 -top-1 flex size-4.5 animate-check-pop items-center justify-center rounded-full bg-brand-primary text-white ring-2 ring-surface motion-reduce:animate-none">
                                        <Check className="size-2.5" strokeWidth={4} />
                                      </span>
                                    )}
                                  </span>
                                  <span className={`min-w-0 flex-1 type-caption font-semibold leading-tight ${on ? "text-fg" : "text-fg-muted"}`}>
                                    {ingredientName}
                                    {ingredient.count && ingredient.count > 1 ? ` ×${ingredient.count}` : ""}
                                  </span>
                                </button>
                                {on && (
                                  <PriceField
                                    key={priceOf(ingredient, setup)}
                                    value={priceOf(ingredient, setup)}
                                    currency={currency}
                                    label={t("motion.builder.price", { name: ingredientName })}
                                    disabled={!canEdit}
                                    onCommit={(price) => setPrice(current, ingredient, price)}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mx-auto w-full max-w-[16rem] space-y-1.5 @2xl:sticky @2xl:top-4 @2xl:self-start">
                  <p className="text-center type-caption font-semibold text-fg-secondary">{t("motion.builder.try")}</p>
                  <BuilderDemo
                    branding={branding}
                    language={language}
                    kind={current}
                    setup={setup}
                    nameOf={nameOf}
                    groupName={groupName}
                    labels={{ finish: t("motion.builder.finish"), stage: t(`builder.kinds.${current}`) }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="type-caption text-fg-muted">{t("motion.builder.none")}</p>
          )}
        </>
      )}
    </section>
  );
}
