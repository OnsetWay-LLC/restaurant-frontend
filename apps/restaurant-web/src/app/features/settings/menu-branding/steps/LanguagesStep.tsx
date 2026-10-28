import {
  useState,
} from "react";

import {
  Check,
  Crown,
  Languages,
} from "lucide-react";

import {
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  useQueryClient,
} from "@tanstack/react-query";

import {
  Badge,
  Button,
  InfoBanner,
  toast,
} from "@onsetway/ui";

import {
  FormAlertBox,
} from "../../../../templates/FormAlertBox";

import {
  useUpdateRestaurantProfile,
} from "../../../organization/restaurant/restaurant.queries";

import {
  useBrandingPage,
} from "../branding-page-context";

import {
  StepCard,
} from "../components/StepCard";

import {
  makeMainLanguage,
  MENU_LANGUAGE_LIMIT,
  sameLanguages,
  toggleMenuLanguage,
} from "../menu-branding-logic";

import {
  menuBrandingKey,
} from "../menu-branding.queries";

/*
 * ==========================================
 * STEP 1 — MENU LANGUAGES
 * ==========================================
 *
 * PATCH /organization/restaurant { menu_languages }
 * (Menu v2.0 §1.1, org.restaurant.update).
 *
 * One or two of the nine system languages.
 * The first is the main one: every name must
 * exist in it; guests reading another
 * language see it. Restaurant-wide, so it is
 * saved on its own button (not the draft).
 */
export function LanguagesStep() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { languages, canEditLanguages } = useBrandingPage();
  const update = useUpdateRestaurantProfile();
  const client = useQueryClient();
  const [picked, setPicked] = useState<string[]>(languages);
  const [seen, setSeen] = useState(languages);

  if (!sameLanguages(seen, languages)) {
    setSeen(languages);
    setPicked(languages);
  }

  const changed = !sameLanguages(picked, languages);
  const full = picked.length >= MENU_LANGUAGE_LIMIT;
  const alert = update.error ? mapServerError(update.error).alert ?? null : null;

  const save = async () => {
    await update.mutateAsync({ menu_languages: picked });
    await client.invalidateQueries({ queryKey: menuBrandingKey });
    toast.success(t("languages.saved"));
  };

  return (
    <StepCard step="languages" icon={<Languages />}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SUPPORTED_LANGUAGES.map((language) => {
          const position = picked.indexOf(language.code);
          const on = position >= 0;
          const locked = !on && full;

          return (
            <button
              key={language.code}
              type="button"
              aria-pressed={on}
              disabled={!canEditLanguages || locked}
              onClick={() => setPicked((current) => toggleMenuLanguage(current, language.code))}
              className={`group relative flex items-center gap-3 rounded-card border p-3 text-start transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed ${
                on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:-translate-y-0.5 hover:border-brand-primary/40 hover:shadow-sm"
              } ${locked ? "opacity-45" : ""}`}
            >
              <span
                aria-hidden="true"
                className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase transition-colors ${on ? "bg-brand-primary text-white" : "bg-surface-muted text-fg-secondary"}`}
              >
                {on ? position + 1 : language.code}
              </span>
              <span className="min-w-0 flex-1">
                <span lang={language.code} dir={language.direction} className="block type-label font-semibold text-fg">
                  {language.nativeName}
                </span>
                <span className="block type-caption text-fg-muted">{t(`languages.names.${language.code}`)}</span>
              </span>
              {on && (position === 0 ? <Badge variant="primary">{t("languages.main")}</Badge> : <Badge variant="neutral">{t("languages.second")}</Badge>)}
              {on && (
                <span aria-hidden="true" className="absolute -end-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-brand-primary text-white shadow">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {picked.length === 2 && canEditLanguages && (
        <div className="flex flex-wrap items-center gap-3 rounded-card bg-surface-muted p-3">
          <Crown className="size-4 text-brand-primary" aria-hidden="true" />
          <p className="flex-1 type-body-sm text-fg-secondary">{t("languages.mainHint")}</p>
          <Button size="sm" variant="outline" onClick={() => setPicked((current) => makeMainLanguage(current, current[1]))}>
            {t("languages.makeMain", { language: SUPPORTED_LANGUAGES.find((entry) => entry.code === picked[1])?.nativeName ?? picked[1] })}
          </Button>
        </div>
      )}

      <InfoBanner tone="info" title={t("languages.noteTitle")} description={t("languages.note")} />

      {!canEditLanguages && <InfoBanner tone="neutral" title={t("languages.readOnly")} />}

      <FormAlertBox alert={alert} />

      {canEditLanguages && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {picked.length === 0 && <span className="type-body-sm text-warning">{t("languages.pickOne")}</span>}
          {changed && picked.length > 0 && (
            <Button variant="ghost" onClick={() => setPicked(languages)}>
              {t("languages.undo")}
            </Button>
          )}
          <Button disabled={!changed || picked.length === 0 || update.isPending} onClick={() => void save().catch(() => undefined)}>
            {update.isPending ? t("languages.saving") : t("languages.save")}
          </Button>
        </div>
      )}
    </StepCard>
  );
}
