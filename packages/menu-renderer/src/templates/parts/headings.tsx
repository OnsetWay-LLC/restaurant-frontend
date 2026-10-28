import {
  useDigital,
} from "../../digital/digital-context";

import type {
  SectionView,
} from "../../menu/menu-model";

import {
  SectionPic,
} from "../kit";

import {
  accent,
  sectionFont,
} from "../kit-logic";

/*
 * ==========================================
 * SECTION TITLES — EIGHT STYLES
 * ==========================================
 *
 * ribbon    on a slanted color ribbon
 * caps      spaced capitals over an accent bar
 * bold      plain and heavy (apps)
 * serif     centred, hand-written line above, diamond rule
 * script    big hand-written title
 * rules     small capitals between long thin rules (fine dining)
 * banner    the section's picture with its name on it
 * ornament  between two Levantine flourishes
 *
 * "Title + picture" (content step) adds the
 * section's picture where the style allows.
 */
function Flourish({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 60 16" aria-hidden="true" className={`h-4 w-14 text-(--mr-accent) ${flip ? "-scale-x-100" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M2 8 H34 M34 8 C40 2, 48 2, 50 8 C48 14, 40 14, 34 8 Z M50 8 L58 8" />
      <circle cx="58" cy="8" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function SectionHead({ section, index }: { section: SectionView; index: number }) {
  const { look, display, t } = useDigital();
  const withPicture = display.categoryStyle === "title_image";
  const full = section.parentName ? `${section.parentName} · ${section.name}` : section.name;

  switch (look.heading) {
    case "ribbon":
      return (
        <div className={`mb-3 flex items-center gap-3 ${index % 2 ? "flex-row-reverse" : ""}`}>
          <h2 className="-skew-x-6 bg-(--mr-primary) px-4 py-1.5 text-lg text-(--mr-on-primary)" style={sectionFont}>
            <span className="inline-block skew-x-6">{full}</span>
          </h2>
          {withPicture && <SectionPic section={section} className="size-12 rounded-full object-cover ring-2 ring-(--mr-surface)" />}
          <span aria-hidden="true" className="h-px flex-1 bg-(--mr-primary) opacity-25" />
        </div>
      );

    case "caps":
      return (
        <div className="mb-3 flex items-center gap-3">
          {withPicture && <SectionPic section={section} className="size-14 rounded-(--mr-r-pic) object-cover" />}
          <div>
            {section.parentName && (
              <p className="text-lg text-(--mr-accent-text)" style={accent}>
                {section.parentName}
              </p>
            )}
            <h2 className="text-3xl leading-none tracking-[0.06em] text-(--mr-primary-text) uppercase" style={sectionFont}>
              {section.name}
            </h2>
            <span aria-hidden="true" className="mt-1.5 block h-1 w-10 rounded-full bg-(--mr-accent)" />
          </div>
        </div>
      );

    case "serif":
      return (
        <div className="mb-4 flex flex-col items-center text-center">
          {withPicture && <SectionPic section={section} className="mb-2 size-16 rounded-full object-cover ring-4 ring-(--mr-surface)" />}
          <p className="text-xl text-(--mr-primary-text)" style={accent}>
            {section.parentName ?? t("sections.ours")}
          </p>
          <h2 className="text-3xl" style={sectionFont}>
            {section.name}
          </h2>
          <div aria-hidden="true" className="mt-2 flex items-center justify-center gap-2 text-(--mr-primary)">
            <span className="h-px w-10 bg-current opacity-60" />
            <span className="size-1.5 rotate-45 bg-current" />
            <span className="h-px w-10 bg-current opacity-60" />
          </div>
        </div>
      );

    case "script":
      return (
        <div className="mb-3 flex items-end gap-3">
          {withPicture && <SectionPic section={section} className="size-16 rounded-full object-cover shadow-md" />}
          <div className="min-w-0">
            {section.parentName && <p className="text-xs font-bold tracking-[0.2em] text-(--mr-muted) uppercase">{section.parentName}</p>}
            <h2 className="text-[2.6rem] leading-[1.05] text-(--mr-primary-text)" style={accent}>
              {section.name}
            </h2>
          </div>
        </div>
      );

    case "rules":
      return (
        <div className="mb-5 flex flex-col items-center text-center">
          {withPicture && <SectionPic section={section} className="mb-3 h-28 w-full rounded-(--mr-r-pic) object-cover opacity-90" />}
          <div className="flex w-full items-center gap-3">
            <span aria-hidden="true" className="h-px flex-1 bg-(--mr-primary) opacity-50" />
            <h2 className="text-sm tracking-[0.4em] text-(--mr-primary-text) uppercase" style={sectionFont}>
              {section.name}
            </h2>
            <span aria-hidden="true" className="h-px flex-1 bg-(--mr-primary) opacity-50" />
          </div>
          {section.parentName && (
            <p className="mt-1 text-lg text-(--mr-muted)" style={accent}>
              {section.parentName}
            </p>
          )}
        </div>
      );

    case "banner":
      return withPicture ? (
        <div className="relative mb-3 h-32 overflow-hidden rounded-(--mr-r)">
          <SectionPic section={section} className="mr-ken-burns size-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/75 via-black/25 to-transparent" />
          <div className="absolute inset-x-4 bottom-3 text-white">
            {section.parentName && <p className="text-xs font-bold tracking-[0.18em] uppercase opacity-80">{section.parentName}</p>}
            <h2 className="text-3xl leading-tight" style={sectionFont}>
              {section.name}
            </h2>
          </div>
          <span aria-hidden="true" className="absolute end-4 top-3 h-1.5 w-10 rounded-full bg-(--mr-primary)" />
        </div>
      ) : (
        <div className="mb-3 border-s-4 border-(--mr-primary) ps-3">
          <h2 className="text-3xl leading-tight" style={sectionFont}>
            {full}
          </h2>
        </div>
      );

    case "ornament":
      return (
        <div className="mb-4 flex flex-col items-center text-center">
          {withPicture && <SectionPic section={section} className="mb-2 size-16 rounded-full object-cover ring-2 ring-(--mr-accent)" />}
          <div className="flex items-center gap-2">
            <Flourish flip />
            <h2 className="text-3xl text-(--mr-primary-text)" style={sectionFont}>
              {section.name}
            </h2>
            <Flourish />
          </div>
          {section.parentName && (
            <p className="text-lg text-(--mr-accent-text)" style={accent}>
              {section.parentName}
            </p>
          )}
        </div>
      );

    default:
      return (
        <div className="mb-3 flex items-center gap-3">
          {withPicture && <SectionPic section={section} className="size-11 rounded-(--mr-r-pic) object-cover" />}
          <h2 className="text-xl font-extrabold" style={sectionFont}>
            {full}
          </h2>
        </div>
      );
  }
}
