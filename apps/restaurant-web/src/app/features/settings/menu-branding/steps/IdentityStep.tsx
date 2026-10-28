import {
  useEffect,
  useState,
} from "react";

import {
  BadgeCheck,
  ImageIcon,
  RotateCcw,
  LayoutTemplate,
  Moon,
  Sun,
  Trash2,
  Type,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  BRAND_MARKS,
  FONT_ROLES,
  LOGO_PLACEMENTS,
  LOGO_SCALE,
  fontStack,
  loadMenuFonts,
  MENU_FONTS,
  mediaUrl,
  menuFont,
} from "@onsetway/menu-renderer";

import type {
  BrandingFonts,
  BrandMark,
  FontRole,
  LogoPlacement,
  LogoVariant,
  MenuMedium,
} from "@onsetway/menu-renderer";

import {
  Button,
  FileDropzone,
  Slider,
  SegmentedControl,
  Switch,
} from "@onsetway/ui";

import {
  FormAlertBox,
} from "../../../../templates/FormAlertBox";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  useBrandingPage,
} from "../branding-page-context";

import {
  LocalizedInputs,
} from "../components/LocalizedInputs";

import {
  StepCard,
} from "../components/StepCard";

import {
  checkLogoFile,
} from "../logo-file";

/*
 * ==========================================
 * STEP 4 — LOGO & FONTS
 * ==========================================
 *
 * Logo: PNG / JPG / WebP up to 5 MB, checked
 * here before upload. A second, light logo
 * is optional — dark designs use it.
 *
 * Name: what the menu calls the restaurant,
 * per menu language.
 *
 * Fonts: one per kind of text (name, section
 * titles, dishes, prices, descriptions,
 * touches), or one font for everything, for
 * the QR menu and (unless "same for print")
 * the printed one. Each card is written in
 * its own font, Arabic and Latin, so the
 * owner sees, not imagines.
 */
function LogoSlot({ variant }: { variant: LogoVariant }) {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { branding, editor, canEdit, mediaBase } = useBrandingPage();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const current = mediaUrl(variant === "light" ? branding.logoUrl : branding.logoDarkUrl, mediaBase);

  const pick = async (next: File | null) => {
    setFile(next);
    setProblem(null);
    setError(null);

    if (!next) {
      return;
    }

    const issue = checkLogoFile(next);

    if (issue) {
      setProblem(t(`identity.logoErrors.${issue}`));

      return;
    }

    try {
      await editor.uploadLogo(variant, next, next.name);
      setFile(null);
    } catch (caught) {
      setError(caught);
    }
  };

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 type-label font-semibold text-fg">
        {variant === "light" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
        {t(`identity.logo.${variant}.title`)}
      </p>
      <p className="type-caption text-fg-muted">{t(`identity.logo.${variant}.hint`)}</p>

      {current ? (
        <div className={`flex items-center gap-4 rounded-card border border-border p-3 ${variant === "dark" ? "bg-neutral-900" : "bg-surface-muted"}`}>
          <img src={current} alt={t(`identity.logo.${variant}.title`)} className="h-16 w-24 object-contain" />
          <span className={`flex-1 inline-flex items-center gap-1.5 type-caption ${variant === "dark" ? "text-white/80" : "text-success"}`}>
            <BadgeCheck className="size-4" aria-hidden="true" />
            {t("identity.logo.uploaded")}
          </span>
          {canEdit && (
            <Button size="sm" variant="ghost" className={variant === "dark" ? "text-white hover:bg-white/10" : ""} onClick={() => void editor.deleteLogo(variant).catch(setError)}>
              <Trash2 aria-hidden="true" />
              {t("identity.logo.remove")}
            </Button>
          )}
        </div>
      ) : (
        <FileDropzone
          file={file}
          onFileChange={(next) => void pick(next)}
          accept="image/png,image/jpeg,image/webp"
          title={editor.uploading && file ? t("identity.logo.uploading") : t("identity.logo.drop")}
          hint={t("identity.logo.rules")}
          removeLabel={t("identity.logo.remove")}
          error={problem}
          disabled={!canEdit || editor.uploading}
          locale={i18n.language}
        />
      )}
      <FormAlertBox alert={error ? (mapServerError(error).alert ?? null) : null} />
    </div>
  );
}

/*
 * A line written in each role's own font, so
 * the owner sees which text is which.
 */
const SPECIMENS: Record<FontRole, string> = {
  brand: "",
  section: "المشويات · Grills",
  item: "برغر كلاسيك · Classic Burger",
  price: "4.50 · ٤٫٥٠",
  body: "خبز طازج وصوص البيت · Fresh bun, house sauce",
  accent: "طعم لا يُنسى · Made with love",
};

type FontTarget = FontRole | "all";

function setFonts(fonts: BrandingFonts, target: FontTarget, id: string): BrandingFonts {
  if (target === "all") {
    return { ...(Object.fromEntries(FONT_ROLES.map((role) => [role, id])) as Record<FontRole, string>), unified: true };
  }

  return { ...fonts, [target]: id };
}

function FontGrid({ medium, target }: { medium: MenuMedium; target: FontTarget }) {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();
  const fonts = branding.fonts[medium];
  const chosen = target === "all" ? fonts.body : fonts[target];
  const label = target === "all" ? t("identity.fonts.unified") : t(`identity.fonts.roles.${target}`);

  return (
    <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={label}>
      {MENU_FONTS.map((font) => {
        const on = chosen === font.id;

        return (
          <button
            key={font.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!canEdit}
            onClick={() => update((current) => ({ ...current, fonts: { ...current.fonts, [medium]: setFonts(current.fonts[medium], target, font.id) } }))}
            className={`rounded-card border p-3 text-start transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
              on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:border-brand-primary/40"
            }`}
          >
            <span className="block truncate text-xl leading-snug text-fg" style={{ fontFamily: fontStack(font.id), fontWeight: target === "body" ? 400 : 700 }}>
              <span lang="ar">برغر كلاسيك</span> · <span lang="en">Classic Burger</span>
            </span>
            <span className="mt-1 block type-caption text-fg-muted">
              {font.latinFamily} + {font.arabicFamily} · {t(`identity.fonts.mood.${font.mood}`)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/*
 * The six kinds of text, each written in its
 * current font; picking one opens its fonts.
 */
function RolePicker({ medium, role, onRole }: { medium: MenuMedium; role: FontRole; onRole: (role: FontRole) => void }) {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, displayName } = useBrandingPage();
  const fonts = branding.fonts[medium];

  return (
    <div role="tablist" aria-label={t("identity.fonts.rolesTitle")} className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {FONT_ROLES.map((entry) => {
        const on = entry === role;

        return (
          <button
            key={entry}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onRole(entry)}
            className={`min-w-0 rounded-card border px-3 py-2 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
              on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:border-brand-primary/40"
            }`}
          >
            <span className="block type-caption font-semibold text-fg-secondary">{t(`identity.fonts.roles.${entry}`)}</span>
            <span className="block truncate text-lg leading-snug text-fg" style={{ fontFamily: fontStack(fonts[entry]), fontWeight: entry === "body" ? 400 : 700 }}>
              {entry === "brand" ? displayName || "—" : SPECIMENS[entry]}
            </span>
            <span className="block truncate type-caption text-fg-muted">{menuFont(fonts[entry]).latinFamily}</span>
          </button>
        );
      })}
    </div>
  );
}

/*
 * What heads both menus: logo, name, or both.
 * A "logo only" pick without a logo still
 * shows the name (said under the cards).
 */
function BrandMarkPicker() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit, displayName, mediaBase } = useBrandingPage();
  const logo = mediaUrl(branding.logoUrl, mediaBase);

  const sample = (mark: BrandMark) => (
    <span className="flex h-14 items-center justify-center gap-2 rounded-input bg-surface-muted px-3">
      {mark !== "name" &&
        (logo ? (
          <img src={logo} alt="" className="size-9 rounded-full bg-white object-contain p-1" />
        ) : (
          <span className="flex size-9 items-center justify-center rounded-full border border-dashed border-border text-fg-muted">
            <ImageIcon className="size-4" aria-hidden="true" />
          </span>
        ))}
      {mark !== "logo" && <span className="truncate type-label font-bold text-fg">{displayName || "—"}</span>}
    </span>
  );

  return (
    <section className="space-y-3">
      <div>
        <h3 className="type-label font-semibold text-fg">{t("identity.brandMark.title")}</h3>
        <p className="type-caption text-fg-muted">{t("identity.brandMark.hint")}</p>
      </div>
      <div role="radiogroup" aria-label={t("identity.brandMark.title")} className="grid gap-3 sm:grid-cols-3">
        {BRAND_MARKS.map((mark) => {
          const on = branding.brandMark === mark;

          return (
            <button
              key={mark}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!canEdit}
              onClick={() => update((current) => ({ ...current, brandMark: mark }))}
              className={`space-y-2 rounded-card border p-3 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:border-brand-primary/40"
              }`}
            >
              {sample(mark)}
              <span className="block type-label font-semibold text-fg">{t(`identity.brandMark.${mark}`)}</span>
            </button>
          );
        })}
      </div>
      {branding.brandMark === "logo" && !logo && <p className="type-caption text-warning">{t("identity.brandMark.logoMissing")}</p>}
    </section>
  );
}

/*
 * The name on the menu, per menu language.
 * Empty = the restaurant's registered name.
 */
function MenuName() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, restaurantName } = useBrandingPage();

  return (
    <LocalizedInputs
      id="menu-name"
      label={t("identity.name.title")}
      hint={t("identity.name.hint")}
      max={60}
      value={branding.texts.name}
      placeholder={() => restaurantName || undefined}
      onChange={(next) => update((current) => ({ ...current, texts: { ...current.texts, name: next } }))}
    />
  );
}

/*
 * Where the logo sits and how big — drawn as
 * little sketches; the preview shows the real
 * thing. "Design's choice" keeps the design's.
 */
function LogoSketch({ placement }: { placement: LogoPlacement }) {
  const dot = "rounded-full bg-brand-primary/70";
  const line = "h-1.5 rounded-full bg-fg-muted/50";

  if (placement === "banner") {
    return (
      <span className="flex h-14 flex-col items-center justify-center gap-1.5 rounded-input bg-surface-muted px-3">
        <span className="h-5 w-full rounded-md bg-brand-primary/70" />
        <span className={`${line} w-12`} />
      </span>
    );
  }

  if (placement === "start") {
    return (
      <span className="flex h-14 items-center gap-2 rounded-input bg-surface-muted px-3">
        <span className={`size-7 shrink-0 ${dot}`} />
        <span className={`${line} w-14`} />
      </span>
    );
  }

  if (placement === "center") {
    return (
      <span className="flex h-14 flex-col items-center justify-center gap-1.5 rounded-input bg-surface-muted px-3">
        <span className={`size-6 ${dot}`} />
        <span className={`${line} w-14`} />
      </span>
    );
  }

  return (
    <span className="flex h-14 items-center justify-center rounded-input bg-surface-muted px-3 text-fg-muted">
      <LayoutTemplate className="size-5" aria-hidden="true" />
    </span>
  );
}

function LogoPlacementPicker() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();
  const hidden = branding.brandMark === "name";

  return (
    <section className="space-y-3">
      <div>
        <h3 className="type-label font-semibold text-fg">{t("identity.placement.title")}</h3>
        <p className="type-caption text-fg-muted">{t(hidden ? "identity.placement.nameOnly" : "identity.placement.hint")}</p>
      </div>
      <div role="radiogroup" aria-label={t("identity.placement.title")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LOGO_PLACEMENTS.map((placement) => {
          const on = branding.logoPlacement === placement;

          return (
            <button
              key={placement}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!canEdit || hidden}
              onClick={() => update((current) => ({ ...current, logoPlacement: placement }))}
              className={`space-y-2 rounded-card border p-2.5 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${
                on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:border-brand-primary/40"
              }`}
            >
              <LogoSketch placement={placement} />
              <span className="block type-label font-semibold text-fg">{t(`identity.placement.${placement}`)}</span>
            </button>
          );
        })}
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="flex-1 type-body-sm font-semibold text-fg">{t("identity.placement.size")}</span>
          {branding.logoScale !== 1 && canEdit && !hidden && (
            <Button size="sm" variant="ghost" onClick={() => update((current) => ({ ...current, logoScale: 1 }))}>
              <RotateCcw aria-hidden="true" />
              {t("identity.placement.sizeReset")}
            </Button>
          )}
        </div>
        <Slider
          aria-label={t("identity.placement.size")}
          min={LOGO_SCALE.min * 100}
          max={LOGO_SCALE.max * 100}
          step={LOGO_SCALE.step * 100}
          value={Math.round(branding.logoScale * 100)}
          disabled={!canEdit || hidden}
          format={(value) => `${value}%`}
          onValueChange={(value) => update((current) => ({ ...current, logoScale: value / 100 }))}
        />
        <p className="type-caption text-fg-muted">{t("identity.placement.sizeHint")}</p>
      </div>
    </section>
  );
}

export function IdentityStep() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit, showPreview } = useBrandingPage();
  const [medium, setMedium] = useState<MenuMedium>("digital");
  const [role, setRole] = useState<FontRole>("brand");
  const same = FONT_ROLES.every((entry) => branding.fonts.print[entry] === branding.fonts.digital[entry]) && branding.fonts.print.unified === branding.fonts.digital.unified;
  const [linked, setLinked] = useState(same);

  // the cards show each face in itself
  useEffect(() => {
    void loadMenuFonts(MENU_FONTS.map((font) => font.id));
  }, []);

  const editing: MenuMedium = linked ? "digital" : medium;
  const unified = branding.fonts[editing].unified;

  const setLinkedFonts = (on: boolean) => {
    setLinked(on);

    if (on) {
      update((current) => ({ ...current, fonts: { ...current.fonts, print: { ...current.fonts.digital } } }));
    }
  };

  /*
   * One font for everything: every role takes
   * the text font. Turning it off keeps them,
   * the owner then changes the ones wanted.
   */
  const setUnified = (on: boolean) =>
    update((current) => {
      const fonts = current.fonts[editing];

      return { ...current, fonts: { ...current.fonts, [editing]: on ? setFonts(fonts, "all", fonts.body) : { ...fonts, unified: false } } };
    });

  // while linked, the printed menu follows the QR menu
  useEffect(() => {
    if (linked && !same) {
      update((current) => ({ ...current, fonts: { ...current.fonts, print: { ...current.fonts.digital } } }));
    }
  }, [linked, same, update]);

  return (
    <StepCard step="identity" icon={<Type />}>
      <section className="grid gap-5 lg:grid-cols-2">
        <LogoSlot variant="light" />
        <LogoSlot variant="dark" />
      </section>

      <MenuName />

      <BrandMarkPicker />

      <LogoPlacementPicker />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1">
            <h3 className="type-label font-semibold text-fg">{t("identity.fonts.title")}</h3>
            <p className="type-caption text-fg-muted">{t("identity.fonts.hint")}</p>
          </div>
          <label className="flex items-center gap-2 type-body-sm text-fg-secondary">
            <Switch checked={linked} onCheckedChange={setLinkedFonts} disabled={!canEdit} />
            {t("identity.fonts.same")}
          </label>
        </div>

        {!linked && (
          <SegmentedControl
            aria-label={t("preview.which")}
            size="sm"
            value={medium}
            onValueChange={(value) => {
              setMedium(value as MenuMedium);
              showPreview(value as MenuMedium);
            }}
            options={[
              { value: "digital", label: t("preview.digital") },
              { value: "print", label: t("preview.print") },
            ]}
          />
        )}

        <label className="flex items-center gap-2 type-body-sm text-fg-secondary">
          <Switch checked={unified} onCheckedChange={setUnified} disabled={!canEdit} />
          {t("identity.fonts.unified")}
        </label>

        {unified ? (
          <FontGrid medium={editing} target="all" />
        ) : (
          <div className="space-y-3">
            <p className="type-caption text-fg-muted">{t("identity.fonts.rolesHint")}</p>
            <RolePicker medium={editing} role={role} onRole={setRole} />
            <div role="tabpanel" aria-label={t(`identity.fonts.roles.${role}`)} className="space-y-2">
              <p className="type-body-sm font-semibold text-fg">{t("identity.fonts.forRole", { role: t(`identity.fonts.roles.${role}`) })}</p>
              <FontGrid medium={editing} target={role} />
            </div>
          </div>
        )}
      </section>
    </StepCard>
  );
}
