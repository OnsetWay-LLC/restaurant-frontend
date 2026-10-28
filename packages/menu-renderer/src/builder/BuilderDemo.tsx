import {
  useMemo,
  useState,
} from "react";

import {
  Check,
  Sparkles,
} from "lucide-react";

import type {
  BuilderSetup,
  MenuBranding,
} from "../branding/branding.types";

import {
  defaultSelection,
  toggleOption,
} from "../cart/cart";

import type {
  Selection,
} from "../cart/cart";

import type {
  ItemView,
} from "../menu/menu-model";

import {
  MenuThemeRoot,
} from "../shared/MenuThemeRoot";

import {
  IngredientIcon,
} from "./BuilderArt";

import {
  BuilderStage,
} from "./BuilderStage";

import {
  builderGroupViews,
} from "./ingredients";

import type {
  BuilderGroup,
  Ingredient,
} from "./ingredients";

import type {
  BuilderKind,
} from "./layer-art";

/*
 * ==========================================
 * TRY IT — FOR THE OWNER
 * ==========================================
 *
 * The build stage with the ingredients the
 * owner offers, in the restaurant's colors:
 * tap an ingredient and watch it go on, then
 * "finish" plays the oven / the squash.
 */
export interface BuilderDemoProps {
  branding: MenuBranding;
  language: string;
  kind: BuilderKind;
  setup: BuilderSetup;
  nameOf: (ingredient: Ingredient) => string;
  groupName: (group: BuilderGroup, kind: BuilderKind) => string;
  labels: { finish: string; stage: string };
}

export function BuilderDemo({ branding, language, kind, setup, nameOf, groupName, labels }: BuilderDemoProps) {
  const groups = useMemo(() => builderGroupViews(kind, setup, nameOf, (group) => groupName(group, kind)), [kind, setup, nameOf, groupName]);
  const start = useMemo(() => defaultSelection({ kind: "item", groups } as unknown as ItemView), [groups]);
  const [picked, setPicked] = useState<{ base: Selection; selection: Selection } | null>(null);
  const [finishing, setFinishing] = useState(false);

  // a new kind or new ingredient list starts over from the defaults
  const selection = picked && picked.base === start ? picked.selection : start;
  const flat = groups.flatMap((group) => group.options.map((option) => ({ group, option })));

  return (
    <MenuThemeRoot branding={branding} medium="digital" language={language} dir={language === "ar" ? "rtl" : "ltr"} className="overflow-hidden rounded-[1.6rem] p-1 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)] ring-1 ring-black/10">
      <BuilderStage key={kind} kind={kind} groups={groups} selection={selection} finishing={finishing} label={labels.stage} />
      <div className="mr-scroll flex gap-2 overflow-x-auto px-3 pt-3 pb-2">
        {flat.map(({ group, option }) => {
          const on = (selection[group.id] ?? []).includes(option.id);

          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked({ base: start, selection: toggleOption(groups, selection, group.id, option.id) })}
              className="flex w-16 shrink-0 flex-col items-center gap-1 text-center"
            >
              <span className={`relative flex size-14 items-center justify-center rounded-full transition ${on ? "bg-(--mr-primary-soft) ring-[3px] ring-(--mr-primary)" : "bg-(--mr-surface) ring-1 ring-(--mr-border)"}`}>
                {option.layer?.art && <IngredientIcon art={option.layer.art} />}
                {on && (
                  <span className="mr-pop-in absolute -end-0.5 -top-0.5 flex size-4.5 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary)">
                    <Check className="size-3" strokeWidth={3.5} aria-hidden="true" />
                  </span>
                )}
              </span>
              <span className="line-clamp-2 text-[0.66rem] leading-tight font-semibold">{option.name}</span>
            </button>
          );
        })}
      </div>
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            setFinishing(true);
            window.setTimeout(() => setFinishing(false), 1200);
          }}
          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-(--mr-primary) text-sm font-bold text-(--mr-on-primary) shadow-md transition active:scale-95"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          {labels.finish}
        </button>
      </div>
    </MenuThemeRoot>
  );
}
