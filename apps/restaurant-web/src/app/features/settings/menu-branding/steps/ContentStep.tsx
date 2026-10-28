import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  AlignLeft,
  Award,
  Flame,
  Heading,
  Image,
  LayoutList,
  QrCode,
  ShoppingBag,
  Tag,
  WheatOff,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  PAGE_SIZES,
  TEMPLATE_INFO,
} from "@onsetway/menu-renderer";

import type {
  BrandingDisplay,
  CategoryStyle,
  MenuBranding,
  MenuMedium,
  PageSize,
} from "@onsetway/menu-renderer";

import {
  InfoBanner,
  SegmentedControl,
  Switch,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

import {
  PhotoSources,
} from "../components/PhotoSources";

import {
  StepCard,
} from "../components/StepCard";

/*
 * ==========================================
 * STEP 5 — WHAT EACH MENU SHOWS
 * ==========================================
 *
 * Two tabs, because the two menus serve
 * different moments: photos sell on the
 * phone, but cost ink and pages on paper.
 * Every switch shows in the preview at once.
 */
type DisplayKey = keyof Omit<BrandingDisplay, "categoryStyle">;

const DISPLAY: { key: DisplayKey; icon: ReactNode }[] = [
  { key: "showImages", icon: <Image /> },
  { key: "showDescriptions", icon: <AlignLeft /> },
  { key: "showPrices", icon: <Tag /> },
  { key: "showBadges", icon: <Award /> },
  { key: "showCalories", icon: <Flame /> },
  { key: "showAllergens", icon: <WheatOff /> },
];

function ToggleRow({ icon, title, hint, checked, onChange, disabled }: { icon: ReactNode; title: string; hint: string; checked: boolean; onChange: (value: boolean) => void; disabled: boolean }) {
  return (
    <label className={`flex cursor-pointer items-center gap-3 rounded-card border p-3 transition-colors ${checked ? "border-brand-primary/40 bg-brand-soft/60" : "border-border bg-surface"} ${disabled ? "cursor-not-allowed opacity-60" : ""}`}>
      <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-full [&>svg]:size-4 ${checked ? "bg-brand-primary text-white" : "bg-surface-muted text-fg-secondary"}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block type-label font-semibold text-fg">{title}</span>
        <span className="block type-caption text-fg-muted">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </label>
  );
}

function ChoiceCards<T extends string>({ value, options, onChange, disabled, label }: { value: T; options: { value: T; title: string; hint: string; icon: ReactNode }[]; onChange: (value: T) => void; disabled: boolean; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2 sm:grid-cols-3">
      {options.map((option) => {
        const on = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`flex items-start gap-2.5 rounded-card border p-3 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${on ? "border-brand-primary bg-brand-soft" : "border-border bg-surface hover:border-brand-primary/40"}`}
          >
            <span aria-hidden="true" className={`mt-0.5 [&>svg]:size-4 ${on ? "text-brand-primary" : "text-fg-muted"}`}>
              {option.icon}
            </span>
            <span>
              <span className="block type-label font-semibold text-fg">{option.title}</span>
              <span className="block type-caption text-fg-muted">{option.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ContentStep() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit, showPreview } = useBrandingPage();
  const [medium, setMedium] = useState<MenuMedium>("digital");
  const shown = branding[medium];

  const set = (patch: Partial<MenuBranding["digital"] & MenuBranding["print"]>) =>
    update((current) => ({ ...current, [medium]: { ...current[medium], ...patch } }));

  return (
    <StepCard step="content" icon={<LayoutList />}>
      <PhotoSources />

      <SegmentedControl
        aria-label={t("preview.which")}
        tone="primary"
        value={medium}
        onValueChange={(value) => {
          setMedium(value as MenuMedium);
          showPreview(value as MenuMedium);
        }}
        options={[
          { value: "digital", label: t("preview.digital"), description: t("content.digitalHint") },
          { value: "print", label: t("preview.print"), description: t("content.printHint") },
        ]}
      />

      <div className="grid gap-2 sm:grid-cols-2">
        {DISPLAY.map(({ key, icon }) => (
          <ToggleRow
            key={key}
            icon={icon}
            title={t(`content.show.${key}.title`)}
            hint={t(`content.show.${key}.hint`)}
            checked={shown[key]}
            onChange={(value) => set({ [key]: value })}
            disabled={!canEdit}
          />
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="type-label font-semibold text-fg">{t("content.sectionsTitle")}</h3>
        <ChoiceCards<CategoryStyle>
          label={t("content.sectionsTitle")}
          value={shown.categoryStyle}
          onChange={(value) => set({ categoryStyle: value })}
          disabled={!canEdit}
          options={[
            { value: "title", title: t("content.sections.title.title"), hint: t("content.sections.title.hint"), icon: <Heading /> },
            { value: "title_image", title: t("content.sections.title_image.title"), hint: t("content.sections.title_image.hint"), icon: <Image /> },
          ]}
        />
      </div>

      {medium === "digital" ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <ToggleRow
            icon={<ShoppingBag />}
            title={t("content.ordering.title")}
            hint={t("content.ordering.hint")}
            checked={branding.digital.orderingEnabled}
            onChange={(value) => set({ orderingEnabled: value })}
            disabled={!canEdit}
          />
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <h3 className="type-label font-semibold text-fg">{t("content.paperTitle")}</h3>
            <ChoiceCards<PageSize>
              label={t("content.paperTitle")}
              value={branding.print.pageSize}
              onChange={(value) => set({ pageSize: value })}
              disabled={!canEdit}
              options={PAGE_SIZES.map((size) => ({ value: size, title: t(`content.paper.${size}.title`), hint: t(`content.paper.${size}.hint`), icon: <LayoutList /> }))}
            />
          </div>
          <ToggleRow
            icon={<QrCode />}
            title={t("content.qr.title")}
            hint={t("content.qr.hint")}
            checked={branding.print.includeQr}
            onChange={(value) => set({ includeQr: value })}
            disabled={!canEdit}
          />
          {branding.print.showImages && <InfoBanner tone="info" title={t("content.printPhotosNote")} />}
          {TEMPLATE_INFO[branding.template].dark && <InfoBanner tone="warning" title={t("content.darkInkNote")} />}
        </>
      )}
    </StepCard>
  );
}
