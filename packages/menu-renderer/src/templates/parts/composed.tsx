import {
  useDigital,
} from "../../digital/digital-context";

import type {
  ComboView,
  SectionView,
  SellableItem,
} from "../../menu/menu-model";

import {
  sectionFont,
} from "../kit-logic";

import {
  DealCard,
  PickCard,
  SectionItems,
} from "./cards";

import {
  Edge,
  PatternLayer,
} from "./decor";

import {
  SectionHead,
} from "./headings";

/*
 * ==========================================
 * A DESIGN, PUT TOGETHER FROM ITS PARTS
 * ==========================================
 *
 * The hero (heroes.tsx) and the switcher
 * (navs.tsx) come straight from the parts;
 * here are the picks / deals above the
 * sections, each section in its band, and
 * the pattern behind it all.
 */
export function DesignBackdrop() {
  const { look } = useDigital();

  return <PatternLayer pattern={look.pattern} />;
}

export function DesignLead({ featured, combos }: { featured: SellableItem[]; combos: ComboView[] }) {
  const { t, search } = useDigital();
  const picks = featured.filter((entry) => entry.kind === "item");

  if (search) {
    return null;
  }

  return (
    <>
      {picks.length > 0 && (
        <section className="pt-5" aria-label={t("featured.title")}>
          <h2 className="px-4 text-xl font-extrabold" style={sectionFont}>
            {t("featured.popular")}
          </h2>
          <div className="mr-scroll mt-1 flex snap-x items-stretch gap-(--mr-gap) overflow-x-auto px-4 pt-2 pb-3">
            {picks.map((item, index) => (
              <div key={item.id} className="w-40 shrink-0 snap-start">
                <PickCard item={item} index={index} />
              </div>
            ))}
          </div>
        </section>
      )}
      {combos.length > 0 && (
        <section id="mr-mr-combos" data-section-id="mr-combos" aria-label={t("combos.title")} className="flex scroll-mt-40 flex-col gap-(--mr-gap) px-4 pt-3">
          {combos.map((combo, index) => (
            <DealCard key={combo.id} combo={combo} index={index} />
          ))}
        </section>
      )}
    </>
  );
}

/*
 * With an edge style, every other section
 * sits on a tinted band that starts and ends
 * with that edge.
 */
export function DesignSection({ section, index }: { section: SectionView; index: number }) {
  const { look } = useDigital();
  const band = look.edge !== "none" && index % 2 === 1;
  const fill = "color-mix(in oklab, var(--mr-primary) 9%, var(--mr-bg))";

  return (
    <section id={`mr-${section.id}`} data-section-id={section.id} aria-label={section.name} className="scroll-mt-40" style={{ paddingTop: "var(--mr-section-gap)" }}>
      {band && <Edge edge={look.edge} fill={fill} />}
      <div className={`px-4 ${band ? "pt-2 pb-5" : ""}`} style={band ? { background: fill } : undefined}>
        <SectionHead section={section} index={index} />
        <SectionItems section={section} />
      </div>
      {band && <Edge edge={look.edge} fill={fill} flip />}
    </section>
  );
}
