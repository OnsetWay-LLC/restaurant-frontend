import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  ImageOff,
  ImagePlus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  coverPhoto,
  IMAGE_SOURCES,
  mediaUrl,
  photoUrl,
  sectionPhoto,
} from "@onsetway/menu-renderer";

import type {
  ImageSource,
} from "@onsetway/menu-renderer";

import {
  Button,
  FileDropzone,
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
  checkLogoFile,
} from "../logo-file";

import {
  useSampleMenu,
} from "./use-sample-menu";

/*
 * ==========================================
 * WHERE THE PICTURES COME FROM
 * ==========================================
 *
 * Two choices, each "automatic" or "mine":
 *
 * - section pictures: a photo picked from the
 *   section's name, or the picture uploaded
 *   with each category in the menu
 * - the design's cover: the photo it comes
 *   with, or one uploaded here
 *
 * Dish photos always come from the dishes
 * themselves (added with each item).
 */
const ICONS: Record<ImageSource, ReactNode> = {
  auto: <Sparkles />,
  own: <ImagePlus />,
};

function SourceCards({ label, value, onChange, text }: { label: string; value: ImageSource; onChange: (value: ImageSource) => void; text: (value: ImageSource) => { title: string; hint: string } }) {
  const { canEdit } = useBrandingPage();

  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2 sm:grid-cols-2">
      {IMAGE_SOURCES.map((source) => {
        const on = source === value;
        const { title, hint } = text(source);

        return (
          <button
            key={source}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!canEdit}
            onClick={() => onChange(source)}
            className={`flex items-start gap-2.5 rounded-card border p-3 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${
              on ? "border-brand-primary bg-brand-soft shadow-sm" : "border-border bg-surface hover:border-brand-primary/40"
            }`}
          >
            <span aria-hidden="true" className={`flex size-8 shrink-0 items-center justify-center rounded-full [&>svg]:size-4 ${on ? "bg-brand-primary text-white" : "bg-surface-muted text-fg-secondary"}`}>
              {ICONS[source]}
            </span>
            <span>
              <span className="block type-label font-semibold text-fg">{title}</span>
              <span className="block type-caption text-fg-muted">{hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/*
 * What "automatic" picks for each section of
 * the menu shown in the preview.
 */
function SectionMatches() {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { languages, currency } = useBrandingPage();
  const menu = useSampleMenu(languages, i18n.language, currency);

  return (
    <ul className="flex flex-wrap gap-2" aria-label={t("photos.sections.matches")}>
      {menu.categories.map((category) => {
        const photo = sectionPhoto(Object.values(category.names ?? {}).concat(category.name));

        return (
          <li key={category.id} className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 ps-1 pe-3">
            {photo ? (
              <img src={photoUrl(photo)} alt="" className="size-7 rounded-full object-cover" />
            ) : (
              <span className="flex size-7 items-center justify-center rounded-full bg-surface-muted text-fg-muted">
                <ImageOff className="size-3.5" aria-hidden="true" />
              </span>
            )}
            <span className="type-caption font-semibold text-fg">{category.name}</span>
          </li>
        );
      })}
    </ul>
  );
}

function CoverUpload() {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { branding, editor, canEdit, mediaBase } = useBrandingPage();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const own = mediaUrl(branding.coverUrl, mediaBase);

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
      await editor.uploadLogo("cover", next, next.name);
      setFile(null);
    } catch (caught) {
      setError(caught);
    }
  };

  return (
    <div className="space-y-2">
      {own ? (
        <div className="flex items-center gap-3 rounded-card border border-border bg-surface-muted p-2">
          <img src={own} alt={t("photos.cover.yours")} className="h-20 w-32 rounded-input object-cover" />
          <span className="flex-1 type-caption text-success">{t("photos.cover.uploaded")}</span>
          {canEdit && (
            <Button size="sm" variant="ghost" onClick={() => void editor.deleteLogo("cover").catch(setError)}>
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
          title={editor.uploading && file ? t("identity.logo.uploading") : t("photos.cover.drop")}
          hint={t("photos.cover.rules")}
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

export function PhotoSources() {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, mediaBase } = useBrandingPage();
  const images = branding.images;

  const set = (patch: Partial<typeof images>) => update((current) => ({ ...current, images: { ...current.images, ...patch } }));

  return (
    <section className="space-y-5 rounded-card border border-border p-4">
      <div>
        <h3 className="type-label font-semibold text-fg">{t("photos.title")}</h3>
        <p className="type-caption text-fg-muted">{t("photos.hint")}</p>
      </div>

      <div className="space-y-2">
        <p className="type-body-sm font-semibold text-fg">{t("photos.sections.title")}</p>
        <SourceCards
          label={t("photos.sections.title")}
          value={images.sections}
          onChange={(value) => set({ sections: value })}
          text={(value) => ({ title: t(`photos.sections.${value}.title`), hint: t(`photos.sections.${value}.hint`) })}
        />
        {images.sections === "auto" && (
          <div className="space-y-1.5">
            <p className="type-caption text-fg-muted">{t("photos.sections.matches")}</p>
            <SectionMatches />
          </div>
        )}
      </div>

      <div className="space-y-2">
        <p className="type-body-sm font-semibold text-fg">{t("photos.cover.title")}</p>
        <SourceCards
          label={t("photos.cover.title")}
          value={images.cover}
          onChange={(value) => set({ cover: value })}
          text={(value) => ({ title: t(`photos.cover.${value}.title`), hint: t(`photos.cover.${value}.hint`) })}
        />
        {images.cover === "auto" ? (
          <div className="flex items-center gap-3">
            <img src={coverPhoto({ ...branding, images: { ...images, cover: "auto" } }, mediaBase)} alt="" className="h-20 w-32 rounded-input object-cover" />
            <p className="flex items-center gap-1.5 type-caption text-fg-muted">
              <Upload className="size-3.5" aria-hidden="true" />
              {t("photos.cover.autoNote")}
            </p>
          </div>
        ) : (
          <CoverUpload />
        )}
      </div>
    </section>
  );
}
