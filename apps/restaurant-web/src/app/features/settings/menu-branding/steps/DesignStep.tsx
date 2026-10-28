import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Check,
  ImageOff,
  Images,
  LayoutTemplate,
  Moon,
  Scissors,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  applyTemplate,
  DESIGN_FOR,
  DESIGN_KINDS,
  DigitalMenu,
  MENU_TEMPLATES,
  needsCutouts,
  TEMPLATE_INFO,
} from "@onsetway/menu-renderer";

import type {
  DesignKind,
  MenuTemplate,
} from "@onsetway/menu-renderer";

import {
  ChoiceChip,
  InfoBanner,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

import {
  LookPanel,
} from "../components/LookPanel";

import {
  StepCard,
} from "../components/StepCard";

import {
  useSampleMenu,
} from "../components/use-sample-menu";

/*
 * ==========================================
 * STEP 2 — THE DESIGN
 * ==========================================
 *
 * Fifteen designs, many made for one kind of
 * restaurant (burger, pizza, café, five-star,
 * many kitchens, Levantine…); a filter shows
 * the ones made for yours. Each card is a
 * LIVE mini menu in that design, drawn when
 * it scrolls into view. Below: swap any part
 * of the chosen design (LookPanel).
 */
function Tag({ icon, warn = false, children }: { icon: ReactNode; warn?: boolean; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-chip border px-2 py-0.5 type-caption font-medium [&>svg]:size-3.5 ${
        warn ? "border-warning/30 bg-warning/10 text-warning" : "border-border bg-surface-muted text-fg-secondary"
      }`}
    >
      {icon}
      {children}
    </span>
  );
}

/*
 * Draws its content only once it comes near
 * the screen (fifteen live menus at once
 * would be heavy).
 */
function WhenVisible({ children, className }: { children: ReactNode; className: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const element = box.current;

    if (seen || !element) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [seen]);

  return (
    <div ref={box} className={className}>
      {seen ? children : <div className="size-full animate-pulse bg-surface-muted" />}
    </div>
  );
}

function TemplateCard({ template, selected, onPick, disabled }: { template: MenuTemplate; selected: boolean; onPick: () => void; disabled: boolean }) {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { branding, languages, restaurantName, currency, mediaBase } = useBrandingPage();
  const info = TEMPLATE_INFO[template];

  // the selected card shows the owner's swaps; the others their own design
  const look = useMemo(() => {
    const next = selected ? branding : applyTemplate(branding, template);

    return { ...next, digital: { ...next.digital, introAnimation: false, entrance: "none" as const } };
  }, [branding, template, selected]);

  const menu = useSampleMenu(languages, i18n.language, currency);

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onPick}
      className={`group relative flex flex-col overflow-hidden rounded-card border bg-surface text-start transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed ${
        selected ? "border-brand-primary shadow-md ring-2 ring-brand-primary/30" : "border-border hover:-translate-y-1 hover:shadow-md"
      }`}
    >
      <div className="relative h-72 overflow-hidden bg-surface-muted" aria-hidden="true" inert>
        <div className="pointer-events-none absolute top-4 left-1/2 h-[640px] w-[320px] origin-top -translate-x-1/2 scale-[0.42] rounded-[2rem] shadow-xl ring-8 ring-neutral-900">
          <WhenVisible className="size-full overflow-hidden rounded-[1.6rem]">
            <DigitalMenu branding={look} menu={menu} language={i18n.language} restaurantName={restaurantName} mediaBase={mediaBase} />
          </WhenVisible>
        </div>
        <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" />
        {selected && (
          <span className="absolute end-3 top-3 flex size-7 items-center justify-center rounded-full bg-brand-primary text-white shadow">
            <Check className="size-4" strokeWidth={3} />
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="type-label font-semibold text-fg">{t(`design.templates.${template}.name`)}</p>
        <p className="type-body-sm text-fg-secondary">{t(`design.templates.${template}.description`)}</p>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
          {DESIGN_FOR[template].map((kind) => (
            <Tag key={kind} icon={<Images aria-hidden="true" />}>
              {t(`design.kinds.${kind}`)}
            </Tag>
          ))}
          {info.dark && <Tag icon={<Moon aria-hidden="true" />}>{t("design.darkPage")}</Tag>}
        </div>
      </div>
    </button>
  );
}

export function DesignStep() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();
  const [kind, setKind] = useState<DesignKind | null>(null);
  const shown = MENU_TEMPLATES.filter((template) => !kind || DESIGN_FOR[template].includes(kind) || template === branding.template);

  return (
    <StepCard step="design" icon={<LayoutTemplate />}>
      <div className="space-y-2">
        <p className="type-body-sm font-semibold text-fg">{t("design.filter")}</p>
        <div role="radiogroup" aria-label={t("design.filter")} className="flex flex-wrap gap-1.5">
          <ChoiceChip role="radio" aria-checked={kind === null} selected={kind === null} onClick={() => setKind(null)}>
            {t("design.allKinds")}
          </ChoiceChip>
          {DESIGN_KINDS.map((entry) => (
            <ChoiceChip key={entry} role="radio" aria-checked={kind === entry} selected={kind === entry} onClick={() => setKind(entry)}>
              {t(`design.kinds.${entry}`)}
            </ChoiceChip>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {shown.map((template) => (
          <TemplateCard
            key={template}
            template={template}
            selected={branding.template === template}
            disabled={!canEdit}
            onPick={() => update((current) => (current.template === template ? current : applyTemplate(current, template)))}
          />
        ))}
      </div>

      <p className="type-body-sm text-fg-muted">{t("design.switchNote")}</p>

      <LookPanel />

      {needsCutouts(branding) ? (
        <InfoBanner tone="warning" icon={<Scissors />} title={t("design.cutoutsTitle")} description={t("design.cutoutsBody")} />
      ) : (
        <InfoBanner tone="info" icon={<ImageOff />} title={t("design.photosTitle")} description={t("design.photosBody")} />
      )}
    </StepCard>
  );
}
