import {
  Star,
} from "lucide-react";

import {
  useDigital,
} from "../../digital/digital-context";

import {
  SectionPic,
} from "../kit";

import type {
  NavProps,
} from "../template-types";

/*
 * ==========================================
 * THE SECTION SWITCHER — FOUR STYLES
 * ==========================================
 *
 * chips      rounded pills
 * underline  words with a sliding accent bar
 * icons      round section pictures with names
 * tiles      square picture tiles (Burger King)
 *
 * It sits in the sticky bar; the active one
 * scrolls into view (MenuBar does that via
 * .mr-scroll and data-section).
 */
function Chips({ sections, activeId, onPick }: NavProps) {
  return (
    <div className="mr-scroll flex gap-1.5 overflow-x-auto px-3 py-2.5">
      {sections.map(({ id, name }) => {
        const active = id === activeId;

        return (
          <button
            key={id}
            type="button"
            data-section={id}
            aria-current={active ? "true" : undefined}
            onClick={() => onPick(id)}
            className={`rounded-(--mr-r-btn) px-4 py-1.5 text-sm font-bold whitespace-nowrap transition ${
              active ? "bg-(--mr-primary) text-(--mr-on-primary) shadow" : "border border-(--mr-primary)/35 text-(--mr-primary-text)"
            }`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

function Underline({ sections, activeId, onPick }: NavProps) {
  return (
    <div className="mr-scroll flex gap-1 overflow-x-auto px-3 py-2">
      {sections.map(({ id, name }) => {
        const active = id === activeId;

        return (
          <button
            key={id}
            type="button"
            data-section={id}
            aria-current={active ? "true" : undefined}
            onClick={() => onPick(id)}
            className={`relative px-3 py-2 text-[0.8rem] font-semibold tracking-[0.12em] whitespace-nowrap uppercase transition ${
              active ? "text-(--mr-primary-text) after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-(--mr-accent)" : "text-(--mr-muted)"
            }`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

function Icons({ sections, activeId, onPick }: NavProps) {
  const { display } = useDigital();

  return (
    <div className="mr-scroll flex gap-3 overflow-x-auto px-3 py-2.5">
      {sections.map(({ id, name, section }) => {
        const active = id === activeId;

        return (
          <button key={id} type="button" data-section={id} aria-current={active ? "true" : undefined} onClick={() => onPick(id)} className="flex w-16 shrink-0 flex-col items-center gap-1">
            <span
              className={`flex size-14 items-center justify-center overflow-hidden rounded-full transition ${
                active ? "ring-4 ring-(--mr-primary)" : "ring-1 ring-(--mr-border)"
              } ${section && display.showImages ? "" : active ? "bg-(--mr-primary)" : "bg-(--mr-surface)"}`}
            >
              {section && display.showImages ? (
                <SectionPic section={section} className="size-full" />
              ) : (
                <Star className={`size-6 ${active ? "text-(--mr-on-primary)" : "text-(--mr-primary-text)"}`} aria-hidden="true" />
              )}
            </span>
            <span className={`line-clamp-2 w-full text-center text-[0.7rem] leading-tight font-bold ${active ? "text-(--mr-primary-text)" : "text-(--mr-muted)"}`}>{name}</span>
          </button>
        );
      })}
    </div>
  );
}

function Tiles({ sections, activeId, onPick }: NavProps) {
  const { display } = useDigital();

  return (
    <div className="mr-scroll flex gap-2 overflow-x-auto px-3 py-2.5">
      {sections.map(({ id, name, section }) => {
        const active = id === activeId;

        return (
          <button
            key={id}
            type="button"
            data-section={id}
            aria-current={active ? "true" : undefined}
            onClick={() => onPick(id)}
            className={`flex w-[4.6rem] shrink-0 flex-col items-center gap-1 rounded-(--mr-r-pic) p-1.5 transition ${
              active ? "bg-(--mr-primary) text-(--mr-on-primary) shadow-md" : "bg-(--mr-surface) text-(--mr-text) ring-1 ring-(--mr-border)"
            }`}
          >
            <span className="flex size-12 items-center justify-center overflow-hidden rounded-[calc(var(--mr-r-pic)-4px)]">
              {section && display.showImages ? <SectionPic section={section} className="size-full" /> : <Star className="size-5" aria-hidden="true" />}
            </span>
            <span className="line-clamp-2 w-full text-center text-[0.68rem] leading-tight font-bold">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function DesignNav(props: NavProps) {
  const { look } = useDigital();

  switch (look.nav) {
    case "underline":
      return <Underline {...props} />;
    case "icons":
      return <Icons {...props} />;
    case "tiles":
      return <Tiles {...props} />;
    default:
      return <Chips {...props} />;
  }
}
