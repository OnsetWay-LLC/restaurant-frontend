import {
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Check,
  Minus,
  Plus,
  X,
  Sparkles,
} from "lucide-react";

import {
  defaultSelection,
  groupsOf,
  pickedOptions,
  selectionProblems,
  toggleOption,
  unitPrice,
} from "../cart/cart";

import type {
  PickedOption,
  Selection,
} from "../cart/cart";

import type {
  GroupView,
  SellableItem,
} from "../menu/menu-model";

import {
  ItemPicture,
} from "../shared/ItemPicture";

import {
  BottomSheet,
} from "./BottomSheet";

import {
  useDigital,
} from "./digital-context";

import {
  priceText,
  reasonText,
} from "./digital-logic";

import {
  Meta as ItemMeta,
} from "../templates/kit";


import {
  BuilderStage,
} from "../builder/BuilderStage";

import {
  IngredientPicker,
} from "../builder/IngredientPicker";

import {
  OVEN_KINDS,
} from "../builder/layer-art";


import {
  prefersReducedMotion,
} from "../shared/media";

/*
 * ==========================================
 * ITEM / MEAL SHEET
 * ==========================================
 *
 * Photo, story, add-ons, how many — and one
 * big button with the live total. A required
 * choice left empty: the button says so, and
 * pressing it jumps to the first one missing
 * and makes it glow.
 */

export interface AddRequest {
  item: SellableItem;
  options: PickedOption[];
  unitPrice: bigint;
  qty: number;

  /*
   * Where the fly-to-cart starts: the pressed
   * button, or its last position.
   */
  source: HTMLElement | DOMRect | null;
  picture: HTMLElement | null;
}

function ruleText(group: GroupView, t: (key: string, values?: Record<string, unknown>) => string): string {
  if (group.max === 1) {
    return t("group.chooseOne");
  }

  if (group.min > 0 && group.min !== group.max) {
    return t("group.chooseBetween", { min: group.min, max: group.max });
  }

  return t("group.chooseUpTo", { count: group.max });
}

function GroupBlock({
  group,
  picked,
  flagged,
  onToggle,
}: {
  group: GroupView;
  picked: string[];
  flagged: boolean;
  onToggle: (optionId: string) => void;
}) {
  const { t, delta } = useDigital();
  const single = group.max === 1;

  return (
    <fieldset id={`mr-group-${group.id}`} className={`rounded-2xl p-3 transition ${flagged ? "bg-(--mr-primary-soft) ring-2 ring-(--mr-accent)" : ""}`}>
      <legend className="sr-only">{group.name}</legend>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="flex-1 font-bold" style={{ fontFamily: "var(--mr-font-item)" }}>
          {group.name}
        </h3>
        <span className={`rounded-full px-2 py-0.5 text-[0.68rem] font-bold ${group.required ? "bg-(--mr-accent) text-(--mr-on-accent)" : "bg-(--mr-primary-soft) text-(--mr-primary-text)"}`}>
          {group.required ? t("group.required") : t("group.optional")}
        </span>
      </div>
      <p className="mb-1.5 text-xs text-(--mr-muted)">{ruleText(group, t)}</p>

      <div className="flex flex-col">
        {group.options.map((option) => {
          const on = picked.includes(option.id);
          const full = !single && !on && picked.length >= group.max;

          return (
            <label
              key={option.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-(--mr-primary-soft) ${option.available && !full ? "" : "cursor-not-allowed opacity-45"}`}
            >
              <input
                type={single ? "radio" : "checkbox"}
                name={group.id}
                checked={on}
                disabled={!option.available || full}
                onChange={() => onToggle(option.id)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex size-5 shrink-0 items-center justify-center border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-(--mr-accent) ${single ? "rounded-full" : "rounded-md"} ${on ? "border-(--mr-primary) bg-(--mr-primary) text-(--mr-on-primary)" : "border-(--mr-border)"}`}
              >
                {on && (single ? <span className="size-2 rounded-full bg-current" /> : <Check className="size-3.5" strokeWidth={3} />)}
              </span>
              <span className="flex-1 text-[0.95rem]">{option.name}</span>
              <span dir="ltr" className="text-sm text-(--mr-muted)">{delta(option.delta)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export interface ItemSheetProps {
  item: SellableItem | null;

  /*
   * The dish stands whole on a color stage
   * (designs made for cut-out photos), instead
   * of a framed photo.
   */
  stage?: boolean;
  onClose: () => void;
  onAdd: (request: AddRequest) => void;
}

export function ItemSheet({ item, onClose, onAdd, stage = false }: ItemSheetProps) {
  const { t } = useDigital();

  return (
    <BottomSheet open={item !== null} onClose={onClose} label={item?.name ?? t("item.close")}>
      {item && <ItemSheetBody key={item.id} item={item} onClose={onClose} onAdd={onAdd} stage={stage} />}
    </BottomSheet>
  );
}

function ItemSheetBody({ item, onClose, onAdd, stage }: { item: SellableItem; onClose: () => void; onAdd: ItemSheetProps["onAdd"]; stage: boolean }) {
  const { t, display, price, mediaBase, ordering } = useDigital();
  const [selection, setSelection] = useState<Selection>(() => defaultSelection(item));
  const [qty, setQty] = useState(1);
  const [flagged, setFlagged] = useState<string | null>(null);
  const [shot, setShot] = useState(0);
  const pictures = item.imageUrls.length ? item.imageUrls : [item.imageUrl];
  const shown = pictures[Math.min(shot, pictures.length - 1)] ?? null;
  const addButton = useRef<HTMLButtonElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => groupsOf(item, selection), [item, selection]);

  /*
   * A dish made to be built shows the build
   * stage and ingredient tiles (owner can turn
   * it off in "Motion & delight").
   */
  const builder = item.kind === "item" && item.builder && display.builder ? item.builder : null;
  const [finishing, setFinishing] = useState(false);
  const problems = selectionProblems(groups, selection);
  const unit = unitPrice(item, groups, selection);
  const canOrder = ordering && item.available && unit !== null;

  const add = () => {
    if (problems.length) {
      const first = problems[0];

      setFlagged(first);
      body.current?.querySelector(`#mr-group-${CSS.escape(first)}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

      return;
    }

    const request = {
      item,
      options: pickedOptions(groups, selection),
      unitPrice: unit!,
      qty,
      source: addButton.current,
      picture: picture.current?.querySelector("img, svg, div") as HTMLElement | null,
    };

    // the burger's squash / the pizza's turn in the oven, then into the cart
    if (builder && !prefersReducedMotion()) {
      setFinishing(true);
      window.setTimeout(() => onAdd({ ...request, source: addButton.current, picture: picture.current }), OVEN_KINDS.includes(builder) ? 1100 : 650);

      return;
    }

    onAdd(request);
  };

  return (
    <div ref={body} className="flex min-h-full flex-col">
      <div className={builder ? "sticky top-0 z-20 bg-(--mr-bg) pb-2 shadow-[0_14px_18px_-16px_rgba(0,0,0,0.45)]" : "relative"}>
        {builder ? (
          <div ref={picture}>
            <BuilderStage kind={builder} groups={groups} selection={selection} mediaBase={mediaBase} finishing={finishing} label={t("builder.stage", { name: item.name })} />
            <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-(--mr-primary-text)">
              <Sparkles className="size-3.5" aria-hidden="true" />
              {finishing && OVEN_KINDS.includes(builder) ? t("builder.oven") : t("builder.hint")}
            </p>
          </div>
        ) : display.showImages && stage ? (
          <div className="relative mx-3 mt-3 flex h-56 items-end justify-center overflow-hidden rounded-[2rem] bg-(--mr-primary)">
            <div aria-hidden="true" className="absolute -end-10 -top-10 size-40 rounded-full bg-(--mr-accent) opacity-30" />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-14 rounded-t-[50%] bg-(--mr-bg)" />
            <div ref={picture} className="relative mb-2 size-52 drop-shadow-[0_18px_18px_rgba(0,0,0,0.35)]">
              <ItemPicture key={shown ?? "none"} eager name={item.name} imageUrl={shown} art={item.art} mediaBase={mediaBase} cutout className="size-full animate-[mr-fade_0.25s_ease-out]" />
            </div>
          </div>
        ) : display.showImages ? (
          <div ref={picture} className="mx-4 mt-3 aspect-[16/10] overflow-hidden rounded-3xl">
            <ItemPicture key={shown ?? "none"} eager name={item.name} imageUrl={shown} art={item.art} mediaBase={mediaBase} className="size-full animate-[mr-fade_0.25s_ease-out]" />
          </div>
        ) : (
          <div ref={picture} className="h-4" />
        )}
        {/* more than one picture: thumbnails to flip through them */}
        {!builder && display.showImages && pictures.length > 1 && (
          <div className="mt-2 flex justify-center gap-2 px-4" role="group" aria-label={t("item.pictures")}>
            {pictures.map((url, index) => (
              <button
                key={url ?? index}
                type="button"
                aria-label={t("item.pictureNo", { number: index + 1, total: pictures.length })}
                aria-pressed={index === Math.min(shot, pictures.length - 1)}
                onClick={() => setShot(index)}
                className={`size-12 overflow-hidden rounded-xl bg-(--mr-surface) transition ${index === Math.min(shot, pictures.length - 1) ? "ring-2 ring-(--mr-primary)" : "opacity-60 ring-1 ring-(--mr-border) hover:opacity-100"}`}
              >
                <ItemPicture name={item.name} imageUrl={url} art={item.art} mediaBase={mediaBase} className="size-full" />
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={t("item.close")}
          className="absolute end-6 top-5 flex size-9 items-center justify-center rounded-full bg-(--mr-bg)/85 shadow backdrop-blur"
        >
          <X className="size-4.5" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-2 px-5 pt-4">
        {display.showBadges && item.badge && (
          <span className="inline-block rounded-full bg-(--mr-primary-soft) px-2.5 py-0.5 text-xs font-bold text-(--mr-primary-text)">{item.badge}</span>
        )}
        <div className="flex items-start gap-3">
          <h2 className="flex-1 text-2xl leading-tight font-bold" style={{ fontFamily: "var(--mr-font-item)" }}>
            {item.name}
          </h2>
          {display.showPrices && <span className="pt-1 text-lg font-extrabold text-(--mr-primary-text)">{priceText(item, price, t)}</span>}
        </div>
        {display.showDescriptions && item.description && <p className="leading-relaxed text-(--mr-muted)">{item.description}</p>}
        <ItemMeta item={item} />
        {!item.available && <p className="font-semibold text-(--mr-accent-text)">{reasonText(item, t)}</p>}
        {/* open price: the staff set it, so a guest can't add it alone */}
        {ordering && item.available && unit === null && <p className="rounded-xl bg-(--mr-primary-soft) p-3 font-semibold text-(--mr-primary-text)">{t("item.openPriceAsk")}</p>}
      </div>

      {canOrder && (
        <div className="mt-3 flex flex-col gap-1 px-2 pb-2">
          {groups.map((group) => {
            const shared = {
              group,
              picked: selection[group.id] ?? [],
              flagged: flagged === group.id,
              onToggle: (optionId: string) => {
                setFlagged(null);
                setSelection((current) => toggleOption(groups, current, group.id, optionId));
              },
            };

            return builder && group.options.some((option) => option.layer) ? <IngredientPicker key={group.id} {...shared} /> : <GroupBlock key={group.id} {...shared} />;
          })}
        </div>
      )}

      {canOrder && (
        <div className="sticky bottom-0 mt-auto flex items-center gap-3 border-t border-(--mr-border) bg-(--mr-bg) px-4 py-3">
          <div className="flex items-center rounded-full ring-1 ring-(--mr-border)" role="group" aria-label={t("item.quantity")}>
            <button type="button" aria-label="−" disabled={qty <= 1} onClick={() => setQty((value) => Math.max(1, value - 1))} className="flex size-10 items-center justify-center disabled:opacity-35">
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span className="w-7 text-center font-bold tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button type="button" aria-label="+" disabled={qty >= 99} onClick={() => setQty((value) => Math.min(99, value + 1))} className="flex size-10 items-center justify-center disabled:opacity-35">
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
          <button
            ref={addButton}
            type="button"
            onClick={add}
            className={`flex h-12 flex-1 items-center justify-center rounded-full px-4 font-bold shadow-md transition active:scale-[0.98] ${problems.length ? "bg-(--mr-primary-soft) text-(--mr-primary-text)" : "bg-(--mr-primary) text-(--mr-on-primary)"}`}
          >
            {problems.length ? t("item.chooseFirst") : finishing && builder && OVEN_KINDS.includes(builder) ? t("builder.oven") : t("item.addWithPrice", { price: price(unit! * BigInt(qty)) })}
          </button>
        </div>
      )}
    </div>
  );
}
