import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Aperture,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUp,
  Ban,
  Blend,
  Blinds,
  Box,
  CircleArrowDown,
  CircleDashed,
  Coffee,
  Columns2,
  Droplets,
  Expand,
  FlipHorizontal,
  FlipVertical,
  FoldVertical,
  Footprints,
  HandPlatter,
  HeartPulse,
  Keyboard,
  Maximize2,
  MoveHorizontal,
  Orbit,
  Paintbrush,
  PartyPopper,
  PenLine,
  RefreshCw,
  Rocket,
  RotateCcw,
  RotateCw,
  Sparkles,
  Spline,
  Stamp,
  Sun,
  Tornado,
  Type,
  UtensilsCrossed,
  Wand2,
  Waves,
  Zap,
  ZoomIn,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  CART_EFFECTS,
  CartEffectPreview,
  ENTRANCE_STYLES,
  EntrancePreview,
  INTRO_STYLES,
  IntroPreview,
} from "@onsetway/menu-renderer";

import type {
  BrandingDigital,
  CartEffect,
  EntranceStyle,
  IntroStyle,
} from "@onsetway/menu-renderer";

import {
  Button,
  Switch,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

import {
  BuilderSettings,
} from "../components/BuilderSettings";

import {
  StepCard,
} from "../components/StepCard";

/*
 * ==========================================
 * STEP 6 — MOTION & DELIGHT
 * ==========================================
 *
 * Three moments a guest feels the menu move:
 * the opening after the QR scan, dishes
 * coming into view, and an order landing in
 * the cart. Each choice plays at once in a
 * small stage next to it, in the restaurant's
 * own colors; "play again" repeats it.
 */
const INTRO_ICONS: Record<IntroStyle, ReactNode> = {
  ring: <CircleDashed />,
  curtain: <Columns2 />,
  plate: <UtensilsCrossed />,
  steam: <Coffee />,
  sketch: <PenLine />,
  burst: <PartyPopper />,
  spotlight: <Sparkles />,
  bounce: <CircleArrowDown />,
  spin: <RotateCw />,
  flip: <FlipHorizontal />,
  zoom: <ZoomIn />,
  elastic: <Spline />,
  stamp: <Stamp />,
  heartbeat: <HeartPulse />,
  shine: <Sun />,
  typewriter: <Keyboard />,
  letters: <Type />,
  neon: <Zap />,
  wipe: <Paintbrush />,
  shutter: <Blinds />,
  orbit: <Orbit />,
  liquid: <Droplets />,
  ripple: <Waves />,
};

const ENTRANCE_ICONS: Record<EntranceStyle, ReactNode> = {
  rise: <ArrowUp />,
  fade: <Blend />,
  zoom: <ZoomIn />,
  slide: <MoveHorizontal />,
  flip: <FlipVertical />,
  blur: <Aperture />,
  drop: <ArrowDown />,
  swing: <RotateCcw />,
  pop: <Maximize2 />,
  alternate: <ArrowLeftRight />,
  tilt: <Box />,
  unfold: <FoldVertical />,
  rotate: <RefreshCw />,
  none: <Ban />,
};

const CART_ICONS: Record<CartEffect, ReactNode> = {
  arc: <Spline />,
  drop: <ArrowDownToLine />,
  showcase: <Expand />,
  comet: <Rocket />,
  hops: <Footprints />,
  whirl: <Tornado />,
  confetti: <PartyPopper />,
  tray: <HandPlatter />,
};

function Choices<T extends string>({
  label,
  values,
  value,
  icons,
  text,
  onPick,
  disabled,
}: {
  label: string;
  values: readonly T[];
  value: T;
  icons: Record<T, ReactNode>;
  text: (value: T) => { title: string; hint: string };
  onPick: (value: T) => void;
  disabled: boolean;
}) {
  if (values.length > 8) {
    const chosen = text(value);

    return (
      <div className="space-y-2">
        <div role="radiogroup" aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-1.5">
          {values.map((entry) => {
            const on = entry === value;

            return (
              <button
                key={entry}
                type="button"
                role="radio"
                aria-checked={on}
                title={text(entry).hint}
                disabled={disabled}
                onClick={() => onPick(entry)}
                className={`flex min-h-11 items-center gap-2 rounded-card border px-2.5 py-2 text-start transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${
                  on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:border-brand-primary/40"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full transition-colors [&>svg]:size-3.5 ${on ? "bg-brand-primary text-white" : "bg-surface-muted text-fg-secondary"}`}
                >
                  {icons[entry]}
                </span>
                <span className="min-w-0 truncate type-caption font-semibold text-fg">{text(entry).title}</span>
              </button>
            );
          })}
        </div>
        <p aria-live="polite" className="rounded-card bg-surface-muted px-3 py-2 type-caption text-fg-secondary">
          <span className="font-semibold text-fg">{chosen.title}</span> — {chosen.hint}
        </p>
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2">
      {values.map((entry) => {
        const on = entry === value;
        const { title, hint } = text(entry);

        return (
          <button
            key={entry}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onPick(entry)}
            className={`flex items-start gap-2.5 rounded-card border p-3 text-start transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${
              on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:border-brand-primary/40"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex size-8 shrink-0 items-center justify-center rounded-full transition-colors [&>svg]:size-4 ${on ? "bg-brand-primary text-white" : "bg-surface-muted text-fg-secondary"}`}
            >
              {icons[entry]}
            </span>
            <span className="min-w-0">
              <span className="block type-label font-semibold text-fg">{title}</span>
              <span className="block type-caption text-fg-muted">{hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Moment({ title, hint, controls, stage, onReplay, replayLabel }: { title: string; hint: string; controls: ReactNode; stage: ReactNode; onReplay: () => void; replayLabel: string }) {
  return (
    <section className="@container border-t border-border pt-5 first:border-t-0 first:pt-0">
      <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="min-w-0 space-y-3">
          <div>
            <h3 className="type-label font-semibold text-fg">{title}</h3>
            <p className="type-caption text-fg-muted">{hint}</p>
          </div>
          {controls}
        </div>
        <div className="mx-auto w-full max-w-[15rem] space-y-2">
          {stage}
          <Button size="sm" variant="ghost" className="w-full" onClick={onReplay}>
            <RotateCcw aria-hidden="true" />
            {replayLabel}
          </Button>
        </div>
      </div>
    </section>
  );
}

export function MotionStep() {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit, displayName, languages } = useBrandingPage();
  const [introKey, setIntroKey] = useState(0);
  const [entranceKey, setEntranceKey] = useState(0);
  const [cartKey, setCartKey] = useState(0);
  const digital = branding.digital;
  const language = languages.includes(i18n.language) ? i18n.language : (languages[0] ?? "en");
  const replay = t("motion.replay");

  const set = (patch: Partial<BrandingDigital>) => update((current) => ({ ...current, digital: { ...current.digital, ...patch } }));

  return (
    <StepCard step="motion" icon={<Wand2 />}>
      <Moment
        title={t("motion.intro.title")}
        hint={t("motion.intro.hint")}
        replayLabel={replay}
        onReplay={() => setIntroKey((value) => value + 1)}
        controls={
          <>
            <label className="flex items-center gap-2 type-body-sm text-fg-secondary">
              <Switch checked={digital.introAnimation} onCheckedChange={(on) => set({ introAnimation: on })} disabled={!canEdit} />
              {t("motion.intro.on")}
            </label>
            <Choices<IntroStyle>
              label={t("motion.intro.title")}
              values={INTRO_STYLES}
              value={digital.introStyle}
              icons={INTRO_ICONS}
              text={(value) => ({ title: t(`motion.intro.styles.${value}.title`), hint: t(`motion.intro.styles.${value}.hint`) })}
              disabled={!canEdit || !digital.introAnimation}
              onPick={(value) => {
                set({ introStyle: value });
                setIntroKey((key) => key + 1);
              }}
            />
          </>
        }
        stage={
          <IntroPreview
            branding={branding}
            language={language}
            name={displayName}
            tagline={branding.texts.tagline[language] ?? ""}
            playKey={introKey}
            replayLabel={replay}
            skipLabel={t("motion.skip")}
            onReplay={() => setIntroKey((value) => value + 1)}
          />
        }
      />

      <Moment
        title={t("motion.entrance.title")}
        hint={t("motion.entrance.hint")}
        replayLabel={replay}
        onReplay={() => setEntranceKey((value) => value + 1)}
        controls={
          <Choices<EntranceStyle>
            label={t("motion.entrance.title")}
            values={ENTRANCE_STYLES}
            value={digital.entrance}
            icons={ENTRANCE_ICONS}
            text={(value) => ({ title: t(`motion.entrance.styles.${value}.title`), hint: t(`motion.entrance.styles.${value}.hint`) })}
            disabled={!canEdit}
            onPick={(value) => {
              set({ entrance: value });
              setEntranceKey((key) => key + 1);
            }}
          />
        }
        stage={<EntrancePreview branding={branding} language={language} entrance={digital.entrance} playKey={entranceKey} />}
      />

      <Moment
        title={t("motion.cart.title")}
        hint={t("motion.cart.hint")}
        replayLabel={replay}
        onReplay={() => setCartKey((value) => value + 1)}
        controls={
          <Choices<CartEffect>
            label={t("motion.cart.title")}
            values={CART_EFFECTS}
            value={digital.cartEffect}
            icons={CART_ICONS}
            text={(value) => ({ title: t(`motion.cart.styles.${value}.title`), hint: t(`motion.cart.styles.${value}.hint`) })}
            disabled={!canEdit}
            onPick={(value) => {
              set({ cartEffect: value });
              setCartKey((key) => key + 1);
            }}
          />
        }
        stage={
          <CartEffectPreview
            branding={branding}
            language={language}
            effect={digital.cartEffect}
            playKey={cartKey}
            labels={{ dish: t("motion.cart.sampleDish"), added: t("motion.cart.added"), viewOrder: t("motion.cart.viewOrder") }}
          />
        }
      />
      <BuilderSettings />
    </StepCard>
  );
}
