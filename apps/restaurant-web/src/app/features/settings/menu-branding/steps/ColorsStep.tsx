import {
  useState,
} from "react";

import {
  CircleCheck,
  Palette,
  Sparkles,
  TriangleAlert,
  Wand2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  checkPalette,
  COLOR_COUNTS,
  extractPalette,
  isDark,
  mediaUrl,
  paletteFromLogo,
  PALETTE_PRESETS,
  readImagePixels,
  resolveTheme,
  rolesInUse,
} from "@onsetway/menu-renderer";

import type {
  ColorCount,
  PaletteIssue,
  PaletteRole,
} from "@onsetway/menu-renderer";

import {
  Button,
  ColorField,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

import {
  StepCard,
} from "../components/StepCard";

/*
 * ==========================================
 * STEP 3 — COLORS
 * ==========================================
 *
 * 1. How many colors (2–5): the rest are made
 *    from them.
 * 2. A big card per color: tap the swatch for
 *    the picker, or type / paste a hex code.
 *    Each card says if text on it reads well,
 *    with a one-tap fix.
 * 3. Ready palettes, and colors taken from the
 *    logo.
 * Every change glides into the preview (the
 * menu's colors are animated, ~0.65 s).
 */

const SECTION = "space-y-3";

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div>
      <h3 className="type-label font-semibold text-fg">{title}</h3>
      {hint && <p className="type-caption text-fg-muted">{hint}</p>}
    </div>
  );
}

/*
 * The whole palette as one strip: picked
 * colors big, derived ones thin.
 */
function PaletteStrip() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding } = useBrandingPage();
  const theme = resolveTheme(branding.colors, branding.colorCount);
  const used = new Set(rolesInUse(branding.colorCount));

  const bands: { key: string; color: string; label: string; picked: boolean }[] = [
    { key: "primary", color: theme.primary, label: t("colors.roles.primary.name"), picked: true },
    { key: "accent", color: theme.accent, label: t("colors.roles.accent.name"), picked: used.has("accent") },
    { key: "background", color: theme.background, label: t("colors.roles.background.name"), picked: true },
    { key: "surface", color: theme.surface, label: t("colors.roles.surface.name"), picked: used.has("surface") },
    { key: "text", color: theme.text, label: t("colors.roles.text.name"), picked: used.has("text") },
  ];

  return (
    <div className="overflow-hidden rounded-card border border-border shadow-sm">
      <div className="flex h-28">
        {bands.map((band) => (
          <div
            key={band.key}
            className="relative flex items-end p-2 transition-[background-color,flex-grow] duration-700 ease-out"
            style={{ backgroundColor: band.color, flexGrow: band.picked ? 3 : 1 }}
          >
            <span
              className="truncate rounded-full px-2 py-0.5 type-caption font-semibold backdrop-blur-sm"
              style={{ backgroundColor: isDark(band.color) ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.08)", color: isDark(band.color) ? "#fff" : "#141414" }}
            >
              {band.label}
              {!band.picked && ` · ${t("colors.auto")}`}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 bg-surface px-3 py-2 type-caption text-fg-muted">
        <Sparkles className="size-3.5 text-brand-primary" aria-hidden="true" />
        {t("colors.stripHint")}
      </div>
    </div>
  );
}

function CountPicker() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();
  const theme = resolveTheme(branding.colors, branding.colorCount);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label={t("colors.countTitle")}>
      {COLOR_COUNTS.map((count) => {
        const on = branding.colorCount === count;
        const roles = rolesInUse(count);

        return (
          <button
            key={count}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!canEdit}
            onClick={() => update((current) => ({ ...current, colorCount: count as ColorCount }))}
            className={`flex flex-col gap-2 rounded-card border p-3 text-start transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
              on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:-translate-y-0.5 hover:border-brand-primary/40"
            }`}
          >
            <span className="flex -space-x-1.5 rtl:space-x-reverse">
              {roles.map((role) => (
                <span
                  key={role}
                  className="size-6 rounded-full border-2 border-surface shadow-sm transition-[background-color] duration-700"
                  style={{ backgroundColor: branding.colors[role] ?? theme.primary }}
                />
              ))}
            </span>
            <span className="type-section-title text-fg">{count}</span>
            <span className="type-caption text-fg-muted">{t(`colors.count.${count}`)}</span>
          </button>
        );
      })}
    </div>
  );
}

function Readability({ issue, onFix }: { issue: PaletteIssue | undefined; onFix: (hex: string) => void }) {
  const { t } = useTranslation("restaurant/menu-branding");
  const { canEdit } = useBrandingPage();

  /*
   * One spot whose words change, so screen
   * readers hear "readable" turn into the
   * warning (and back).
   */
  return (
    <div className={issue ? "space-y-2 rounded-input bg-warning/10 p-2" : ""}>
      <p aria-live="polite" className={`flex items-start gap-1.5 type-caption ${issue ? "text-warning" : "text-success"}`}>
        {issue ? <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> : <CircleCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />}
        {issue ? t(`colors.issues.${issue.kind}`) : t("colors.readable")}
      </p>
      {issue && issue.options.length > 0 && canEdit && (
        <div className="space-y-1.5">
          <p className="type-caption text-fg-secondary">{t("colors.pickReadable")}</p>
          <div role="group" aria-label={t("colors.pickReadable")} className="flex flex-wrap gap-2">
            {issue.options.map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex}
                aria-label={t("colors.useColor", { hex })}
                onClick={() => onFix(hex)}
                className="size-8 rounded-full border-2 border-surface shadow ring-1 ring-border transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <p className="type-caption text-fg-muted">{t("colors.orOwn")}</p>
        </div>
      )}
    </div>
  );
}

function RoleCards() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();
  const issues = checkPalette(branding.colors, branding.colorCount);

  const setColor = (role: PaletteRole, hex: string) => update((current) => ({ ...current, colors: { ...current.colors, [role]: hex } }));

  return (
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {rolesInUse(branding.colorCount).map((role) => (
        <ColorField
          key={role}
          value={branding.colors[role]}
          onChange={(hex) => setColor(role, hex)}
          disabled={!canEdit}
          label={t(`colors.roles.${role}.name`)}
          description={t(`colors.roles.${role}.paints`)}
          pickLabel={t("colors.pick", { role: t(`colors.roles.${role}.name`) })}
          invalidLabel={t("colors.invalidHex")}
          status={<Readability issue={issues.find((issue) => issue.role === role)} onFix={(hex) => setColor(role, hex)} />}
        />
      ))}
    </div>
  );
}

function Presets() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {PALETTE_PRESETS.map((preset) => {
        const on = branding.colorCount === 5 && rolesInUse(5).every((role) => branding.colors[role] === preset.colors[role]);

        return (
          <button
            key={preset.id}
            type="button"
            aria-pressed={on}
            disabled={!canEdit}
            onClick={() => update((current) => ({ ...current, colorCount: 5, colors: { ...preset.colors } }))}
            className={`group overflow-hidden rounded-card border text-start transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
              on ? "border-brand-primary ring-2 ring-brand-primary/30" : "border-border hover:-translate-y-0.5 hover:shadow-md"
            }`}
          >
            <span className="flex h-14">
              {rolesInUse(5).map((role, index) => (
                <span key={role} className="transition-[flex-grow] duration-500 group-hover:[flex-grow:var(--grow)]" style={{ backgroundColor: preset.colors[role], flexGrow: index === 0 ? 3 : 1, ["--grow" as string]: index === 0 ? 2 : 1.4 }} />
              ))}
            </span>
            <span className="block truncate bg-surface px-2.5 py-1.5 type-caption font-medium text-fg">{t(`colors.presets.${preset.id}`)}</span>
          </button>
        );
      })}
    </div>
  );
}

function FromLogo() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit, goTo, mediaBase } = useBrandingPage();
  const [found, setFound] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const logo = mediaUrl(branding.logoUrl, mediaBase);

  if (!logo) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-dashed border-border p-4">
        <p className="flex-1 type-body-sm text-fg-secondary">{t("colors.logoMissing")}</p>
        <Button size="sm" variant="outline" onClick={() => goTo("identity")}>
          {t("colors.goToLogo")}
        </Button>
      </div>
    );
  }

  const read = async () => {
    setBusy(true);

    try {
      setFound(extractPalette(await readImagePixels(logo)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-card border border-border bg-surface-muted p-4">
      <img src={logo} alt="" className="size-14 rounded-full bg-white object-contain p-1.5 shadow-sm" />
      {found ? (
        <>
          <span className="flex gap-1.5">
            {found.map((color) => (
              <span key={color} title={color} className="size-8 rounded-full border-2 border-surface shadow-sm" style={{ backgroundColor: color }} />
            ))}
          </span>
          <span className="flex-1" />
          <Button size="sm" disabled={!canEdit || !found.length} onClick={() => update((current) => ({ ...current, colorCount: 5, colors: { ...current.colors, ...paletteFromLogo(found) } }))}>
            <Wand2 aria-hidden="true" />
            {t("colors.applyLogo")}
          </Button>
        </>
      ) : (
        <>
          <p className="flex-1 type-body-sm text-fg-secondary">{t("colors.logoReady")}</p>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void read()}>
            <Sparkles aria-hidden="true" />
            {t("colors.readLogo")}
          </Button>
        </>
      )}
    </div>
  );
}

export function ColorsStep() {
  const { t } = useTranslation("restaurant/menu-branding");

  return (
    <StepCard step="colors" icon={<Palette />}>
      <PaletteStrip />

      <section className={SECTION}>
        <SectionTitle title={t("colors.countTitle")} hint={t("colors.countHint")} />
        <CountPicker />
      </section>

      <section className={SECTION}>
        <SectionTitle title={t("colors.yoursTitle")} hint={t("colors.yoursHint")} />
        <RoleCards />
      </section>

      <section className={SECTION}>
        <SectionTitle title={t("colors.presetsTitle")} hint={t("colors.presetsHint")} />
        <Presets />
      </section>

      <section className={SECTION}>
        <SectionTitle title={t("colors.logoTitle")} hint={t("colors.logoHint")} />
        <FromLogo />
      </section>
    </StepCard>
  );
}
