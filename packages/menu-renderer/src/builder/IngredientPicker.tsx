import {
  Check,
  Sparkles,
} from "lucide-react";

import {
  useDigital,
} from "../digital/digital-context";

import type {
  GroupView,
} from "../menu/menu-model";

import {
  mediaUrl,
} from "../shared/media";

import {
  IngredientIcon,
} from "./BuilderArt";

/*
 * ==========================================
 * INGREDIENT TILES
 * ==========================================
 *
 * Each option as a round tile with its
 * ingredient's picture, so picking feels like
 * putting the dish together. One-choice
 * groups switch, the others tick (a full
 * group greys out the rest).
 */
export interface IngredientPickerProps {
  group: GroupView;
  picked: string[];
  flagged: boolean;
  onToggle: (optionId: string) => void;
}

export function IngredientPicker({ group, picked, flagged, onToggle }: IngredientPickerProps) {
  const { t, delta, mediaBase } = useDigital();
  const single = group.max === 1;

  return (
    <fieldset id={`mr-group-${group.id}`} className={`rounded-2xl p-3 transition ${flagged ? "bg-(--mr-primary-soft) ring-2 ring-(--mr-accent)" : ""}`}>
      <legend className="sr-only">{group.name}</legend>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="flex-1 font-bold" style={{ fontFamily: "var(--mr-font-item)" }}>
          {group.name}
        </h3>
        <span className={`rounded-full px-2 py-0.5 text-[0.68rem] font-bold ${group.required ? "bg-(--mr-accent) text-(--mr-on-accent)" : "bg-(--mr-primary-soft) text-(--mr-primary-text)"}`}>
          {single ? (group.required ? t("group.required") : t("group.chooseOne")) : group.min > 0 ? t("group.chooseBetween", { min: group.min, max: group.max }) : t("group.chooseUpTo", { count: group.max })}
        </span>
        {!single && (
          <span dir="ltr" aria-live="polite" className={`text-[0.7rem] font-bold tabular-nums ${picked.length >= group.max ? "text-(--mr-primary-text)" : "text-(--mr-muted)"}`}>
            {picked.length}/{group.max}
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2">
        {group.options.map((option) => {
          const on = picked.includes(option.id);
          const full = !single && !on && picked.length >= group.max;
          const own = mediaUrl(option.layer?.imageUrl, mediaBase);

          return (
            <button
              key={option.id}
              type="button"
              role={single ? "radio" : "checkbox"}
              aria-checked={on}
              disabled={!option.available || full}
              onClick={() => onToggle(option.id)}
              className="group flex flex-col items-center gap-1 text-center disabled:opacity-40"
            >
              <span
                className={`relative flex size-16 items-center justify-center rounded-full transition duration-200 ${
                  on ? "scale-105 bg-(--mr-primary-soft) ring-[3px] ring-(--mr-primary)" : "bg-(--mr-surface) ring-1 ring-(--mr-border) group-hover:ring-(--mr-primary)/50"
                }`}
              >
                {own ? (
                  <img src={own} alt="" className="size-11 object-contain" />
                ) : option.layer?.art ? (
                  <IngredientIcon art={option.layer.art} />
                ) : (
                  <Sparkles className="size-5 text-(--mr-primary-text)" aria-hidden="true" />
                )}
                {on && (
                  <span className="mr-pop-in absolute -end-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary) ring-2 ring-(--mr-bg)">
                    <Check className="size-3" strokeWidth={3.5} aria-hidden="true" />
                  </span>
                )}
                {option.layer && option.layer.count > 1 && (
                  <span className="absolute -start-0.5 -bottom-0.5 rounded-full bg-(--mr-accent) px-1.5 text-[0.62rem] font-bold text-(--mr-on-accent)">×{option.layer.count}</span>
                )}
              </span>
              <span className="line-clamp-2 text-[0.72rem] leading-tight font-semibold">{option.name}</span>
              {option.delta > 0n && (
                <span dir="ltr" className="text-[0.66rem] text-(--mr-muted)">
                  {delta(option.delta)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
