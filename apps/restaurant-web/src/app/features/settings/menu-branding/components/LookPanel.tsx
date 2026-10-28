import type {
  ReactNode,
} from "react";

import {
  Blend,
  Frame,
  Heading,
  LayoutGrid,
  Navigation,
  PanelTop,
  Printer,
  RotateCcw,
  Shapes,
  SquareDashed,
  Rows3,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  DESIGN_RECIPES,
  LOOK_CHOICES,
  LOOK_PARTS,
} from "@onsetway/menu-renderer";

import type {
  DesignLook,
  LookPart,
} from "@onsetway/menu-renderer";

import {
  Button,
  ChoiceChip,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

/*
 * ==========================================
 * MAKE THE DESIGN YOUR OWN
 * ==========================================
 *
 * Every part of the chosen design can be
 * swapped: the top, the section switcher,
 * section titles, dish cards, band edges,
 * background pattern, corners, spacing and
 * the printed layout. The first chip of each
 * row is "the design's own"; the preview
 * changes at once.
 */
const ICONS: Record<LookPart, ReactNode> = {
  hero: <PanelTop />,
  nav: <Navigation />,
  heading: <Heading />,
  card: <LayoutGrid />,
  edge: <Blend />,
  pattern: <Shapes />,
  corners: <SquareDashed />,
  density: <Rows3 />,
  print: <Printer />,
};

export function LookPanel() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();
  const recipe = DESIGN_RECIPES[branding.template];
  const changed = Object.keys(branding.look).length > 0;

  const set = <K extends LookPart>(part: K, value: DesignLook[K] | null) =>
    update((current) => {
      const look = { ...current.look };

      if (value === null || value === DESIGN_RECIPES[current.template][part]) {
        delete look[part];
      } else {
        look[part] = value;
      }

      return { ...current, look };
    });

  return (
    <section className="space-y-4 rounded-card border border-border p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4">
          <Frame />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="type-label font-semibold text-fg">{t("look.title")}</h3>
          <p className="type-caption text-fg-muted">{t("look.hint")}</p>
        </div>
        {changed && canEdit && (
          <Button size="sm" variant="ghost" onClick={() => update((current) => ({ ...current, look: {} }))}>
            <RotateCcw aria-hidden="true" />
            {t("look.reset")}
          </Button>
        )}
      </div>

      {LOOK_PARTS.map((part) => {
        const own = branding.look[part];
        const choices = LOOK_CHOICES[part] as readonly string[];

        return (
          <div key={part} className="space-y-1.5">
            <p className="flex items-center gap-1.5 type-body-sm font-semibold text-fg [&>svg]:size-3.5 [&>svg]:text-fg-muted">
              {ICONS[part]}
              {t(`look.${part}.title`)}
            </p>
            <div role="radiogroup" aria-label={t(`look.${part}.title`)} className="flex flex-wrap gap-1.5">
              <ChoiceChip role="radio" aria-checked={!own} selected={!own} disabled={!canEdit} onClick={() => set(part, null)}>
                {t("look.auto", { value: t(`look.${part}.${recipe[part]}`) })}
              </ChoiceChip>
              {choices
                .filter((value) => value !== recipe[part])
                .map((value) => (
                  <ChoiceChip
                    key={value}
                    role="radio"
                    aria-checked={own === value}
                    selected={own === value}
                    disabled={!canEdit}
                    onClick={() => set(part, value as DesignLook[typeof part])}
                  >
                    {t(`look.${part}.${value}`)}
                  </ChoiceChip>
                ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
