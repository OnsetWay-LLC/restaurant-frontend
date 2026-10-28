import type {
  ReactNode,
} from "react";

import {
  ArrowLeft,
  ArrowRight,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "@onsetway/ui";

import {
  BRANDING_STEPS,
} from "../menu-branding-logic";

import type {
  BrandingStep,
} from "../menu-branding-logic";

import {
  useBrandingPage,
} from "../branding-page-context";

/*
 * ==========================================
 * ONE STEP OF THE WIZARD
 * ==========================================
 *
 * Title, why this step matters, the step's
 * controls, then "Back / Next". Steps aren't
 * locked: the owner can jump anywhere from
 * the step list.
 */
export interface StepCardProps {
  step: BrandingStep;
  icon: ReactNode;
  children: ReactNode;
}

export function StepCard({ step, icon, children }: StepCardProps) {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { goTo } = useBrandingPage();
  const index = BRANDING_STEPS.indexOf(step);
  const previous = BRANDING_STEPS[index - 1];
  const next = BRANDING_STEPS[index + 1];
  const rtl = i18n.dir() === "rtl";
  const Back = rtl ? ArrowRight : ArrowLeft;
  const Forward = rtl ? ArrowLeft : ArrowRight;

  return (
    <section aria-labelledby={`step-${step}-title`} className="rounded-card border border-border bg-surface shadow-xs">
      <header className="flex items-start gap-3 border-b border-border p-5">
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-5">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="type-caption text-fg-muted">{t("steps.counter", { current: index + 1, total: BRANDING_STEPS.length })}</p>
          <h2 id={`step-${step}-title`} className="type-section-title text-fg">
            {t(`steps.${step}.title`)}
          </h2>
          <p className="mt-0.5 type-body-sm text-fg-secondary">{t(`steps.${step}.why`)}</p>
        </div>
      </header>

      <div className="space-y-6 p-5">{children}</div>

      <footer className="flex items-center justify-between gap-3 border-t border-border p-4">
        {previous ? (
          <Button variant="ghost" onClick={() => goTo(previous)}>
            <Back aria-hidden="true" />
            {t(`steps.${previous}.short`)}
          </Button>
        ) : (
          <span />
        )}
        {next && (
          <Button variant="secondary" onClick={() => goTo(next)}>
            {t(`steps.${next}.short`)}
            <Forward aria-hidden="true" />
          </Button>
        )}
      </footer>
    </section>
  );
}
