import {
  INGREDIENTS,
  type BuilderKind,
  type Ingredient,
} from "@onsetway/menu-renderer";

import {
  menuGet,
  menuSend,
  menuUpload,
  namesBody,
  namesError,
  SHORT_NAME_MAX,
  useMenuMutation,
  useMenuQuery,
  type Names,
} from "../menu-common";

/*
 * ==========================================
 * ADD-ON GROUPS (MNU v1.1 §5, v2.0 §2.8, §2.9)
 * ==========================================
 *
 * Options are never deleted, only turned off.
 * Rules: 0 ≤ min ≤ max; a required group has
 * min ≥ 1; no more defaults than max.
 */
export interface ModifierOption {
  id: string;
  name: string;
  names?: Names;
  price_delta: string;
  is_default?: boolean;
  sort_order: number;
  status: "active" | "inactive";

  /*
   * M1 v2.1 §3.5: the layer this option adds
   * to a build-your-order dish. layer_art is a
   * key of the renderer's drawings (the server
   * doesn't check it), layer_count 1–5, and the
   * picture changes only by upload / delete.
   */
  layer_art?: string | null;
  layer_count?: number | null;
  layer_image_url?: string | null;
}

export interface ModifierGroup {
  id: string;
  name: string;
  names?: Names;
  min_select: number;
  max_select: number;
  is_required: boolean;
  status: "active" | "inactive";
  item_count?: number;
  options: ModifierOption[];
}

export interface OptionValues {
  key: string;
  id?: string;
  names: Names;
  price: string;
  isDefault: boolean;
  active: boolean;

  /*
   * The layer on a build-your-order dish:
   * the drawing's key ("" = none), how many
   * ("" = none) and the uploaded picture
   * (read-only here).
   */
  layerArt: string;
  layerCount: string;
  layerImageUrl: string | null;
}

export interface GroupValues {
  names: Names;
  min: string;
  max: string;
  required: boolean;
  active: boolean;
  options: OptionValues[];
}

const PRICE = /^-?\d+([.,]\d{1,4})?$/;

function priceOf(value: string): number {
  return Number(value.trim().replace(",", "."));
}

let optionSeq = 0;

export function newOption(): OptionValues {
  optionSeq += 1;

  return { key: `option-${optionSeq}`, names: {}, price: "0", isDefault: false, active: true, layerArt: "", layerCount: "", layerImageUrl: null };
}

export const LAYER_ART_MAX = 40;
export const LAYER_COUNTS = ["1", "2", "3", "4", "5"] as const;
export const LAYER_IMAGE_TYPES = ["image/png", "image/webp"];
export const LAYER_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/*
 * A cut-out layer picture: PNG or WebP up to
 * 2 MB (§3.5).
 */
export function layerImageProblem(file: Pick<File, "type" | "size">): string | null {
  if (!LAYER_IMAGE_TYPES.includes(file.type)) return "modifiers.layer.errors.imageType";

  return file.size > LAYER_IMAGE_MAX_BYTES ? "modifiers.layer.errors.imageSize" : null;
}

/*
 * The library ingredients of a dish kind that
 * draw a layer; what an option picks from.
 */
export function layerChoices(kind: BuilderKind): Ingredient[] {
  return INGREDIENTS.filter((ingredient) => ingredient.kind === kind);
}

/*
 * The ingredient showing an option's drawing:
 * the one in the dish kind first, else any.
 */
export function ingredientForArt(art: string, kind: BuilderKind | null): Ingredient | null {
  if (!art) return null;

  return INGREDIENTS.find((ingredient) => ingredient.art === art && ingredient.kind === kind) ?? INGREDIENTS.find((ingredient) => ingredient.art === art) ?? null;
}

/*
 * The dish kind a group's drawings belong to
 * most (to open its picker on), or null.
 */
export function guessLayerKind(options: readonly Pick<OptionValues, "layerArt">[]): BuilderKind | null {
  const votes = new Map<BuilderKind, number>();

  for (const option of options) {
    if (!option.layerArt) continue;

    for (const kind of new Set(INGREDIENTS.filter((ingredient) => ingredient.art === option.layerArt).map((ingredient) => ingredient.kind))) {
      votes.set(kind, (votes.get(kind) ?? 0) + 1);
    }
  }

  let best: BuilderKind | null = null;

  for (const [kind, count] of votes) {
    if (!best || count > (votes.get(best) ?? 0)) best = kind;
  }

  return best;
}

export function hasLayers(values: Pick<GroupValues, "options">): boolean {
  return values.options.some((option) => option.layerArt || option.layerCount || option.layerImageUrl);
}

/*
 * Layer fields for the server: null clears.
 */
function layerBody(option: OptionValues) {
  return {
    layer_art: option.layerArt.trim() || null,
    layer_count: option.layerCount ? Number(option.layerCount) : null,
  };
}

export function groupValues(group: ModifierGroup, primary: string): GroupValues {
  return {
    names: group.names ?? { [primary]: group.name },
    min: String(group.min_select),
    max: String(group.max_select),
    required: group.is_required,
    active: group.status === "active",
    options: [...group.options]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((option) => ({
        key: option.id,
        id: option.id,
        names: option.names ?? { [primary]: option.name },
        price: String(Number(option.price_delta)),
        isDefault: Boolean(option.is_default),
        active: option.status === "active",
        layerArt: option.layer_art ?? "",
        layerCount: option.layer_count ? String(option.layer_count) : "",
        layerImageUrl: option.layer_image_url ?? null,
      })),
  };
}

export function groupProblem(values: GroupValues, languages: readonly string[]): string | null {
  const names = namesError(values.names, languages, SHORT_NAME_MAX);

  if (names) return names;
  if (!/^\d+$/.test(values.min) || !/^\d+$/.test(values.max)) return "modifiers.errors.range";

  const min = Number(values.min);
  const max = Number(values.max);

  if (min > max || max < 1) return "modifiers.errors.range";
  if (values.required && min < 1) return "modifiers.errors.required";

  const live = values.options.filter((option) => option.active);

  if (!live.length) return "modifiers.errors.noOptions";
  if (max > live.length) return "modifiers.errors.maxOptions";
  if (live.filter((option) => option.isDefault).length > max) return "modifiers.errors.defaults";

  for (const option of values.options) {
    const problem = namesError(option.names, languages, SHORT_NAME_MAX);

    if (problem) return problem;
    if (!PRICE.test(option.price.trim())) return "modifiers.errors.price";
    if (option.layerArt.trim().length > LAYER_ART_MAX) return "modifiers.layer.errors.art";
    if (option.layerCount && !(LAYER_COUNTS as readonly string[]).includes(option.layerCount)) return "modifiers.layer.errors.count";
  }

  return null;
}

export function createBody(values: GroupValues) {
  return {
    names: namesBody(values.names),
    min_select: Number(values.min),
    max_select: Number(values.max),
    is_required: values.required,
    options: values.options.map((option, index) => ({ names: namesBody(option.names), price_delta: priceOf(option.price), is_default: option.isDefault, sort_order: index, ...layerBody(option) })),
  };
}

export interface GroupPatch {
  group: Record<string, unknown> | null;
  added: Record<string, unknown>[];
  changed: { id: string; body: Record<string, unknown> }[];
}

/*
 * An edit: only what changed. Turning defaults
 * off goes first (changed before added), so the
 * count never passes the limit on the way.
 */
export function editPlan(values: GroupValues, group: ModifierGroup, primary: string): GroupPatch {
  const before = groupValues(group, primary);
  const names = namesBody(values.names, before.names);
  const head: Record<string, unknown> = {
    ...(Object.keys(names).length ? { names } : {}),
    ...(values.min !== before.min ? { min_select: Number(values.min) } : {}),
    ...(values.max !== before.max ? { max_select: Number(values.max) } : {}),
    ...(values.required !== before.required ? { is_required: values.required } : {}),
    ...(values.active !== before.active ? { status: values.active ? "active" : "inactive" } : {}),
  };
  const added: Record<string, unknown>[] = [];
  const changed: GroupPatch["changed"] = [];

  values.options.forEach((option, index) => {
    if (!option.id) {
      added.push({ names: namesBody(option.names), price_delta: priceOf(option.price), is_default: option.isDefault, sort_order: index, ...layerBody(option) });

      return;
    }

    const old = before.options.find((row) => row.id === option.id);

    if (!old) return;

    const optionNames = namesBody(option.names, old.names);
    const layer = layerBody(option);
    const oldLayer = layerBody(old);
    const body: Record<string, unknown> = {
      ...(Object.keys(optionNames).length ? { names: optionNames } : {}),
      ...(priceOf(option.price) !== priceOf(old.price) ? { price_delta: priceOf(option.price) } : {}),
      ...(option.isDefault !== old.isDefault ? { is_default: option.isDefault } : {}),
      ...(option.active !== old.active ? { status: option.active ? "active" : "inactive" } : {}),
      ...(before.options.indexOf(old) !== index ? { sort_order: index } : {}),
      ...(layer.layer_art !== oldLayer.layer_art ? { layer_art: layer.layer_art } : {}),
      ...(layer.layer_count !== oldLayer.layer_count ? { layer_count: layer.layer_count } : {}),
    };

    if (Object.keys(body).length) changed.push({ id: option.id, body });
  });

  changed.sort((a, b) => Number(b.body.is_default === false) - Number(a.body.is_default === false));

  return { group: Object.keys(head).length ? head : null, added, changed };
}

export function useModifierGroups(enabled = true) {
  return useMenuQuery(["modifiers"], () => menuGet<ModifierGroup[]>("/menu/modifier-groups", { include_inactive: true }), enabled);
}

export function useGroupItems(id: string, enabled: boolean) {
  return useMenuQuery(["modifiers", id, "items"], () => menuGet<{ items: { item_id: string; item_name: string; names?: Names; status: string }[] }>(`/menu/modifier-groups/${id}/items`), enabled);
}

export function useCreateGroup() {
  return useMenuMutation((body: ReturnType<typeof createBody>) => menuSend<ModifierGroup>("post", "/menu/modifier-groups", body));
}

/*
 * Several requests in order; a failure stops and
 * the list reloads with what went through.
 */
export function useEditGroup() {
  return useMenuMutation(async ({ id, plan }: { id: string; plan: GroupPatch }) => {
    for (const row of plan.changed) await menuSend("patch", `/menu/modifier-options/${row.id}`, row.body);
    for (const body of plan.added) await menuSend("post", `/menu/modifier-groups/${id}/options`, body);
    if (plan.group) await menuSend("patch", `/menu/modifier-groups/${id}`, plan.group);
  });
}

/*
 * The option's cut-out layer picture (§3.5):
 * both answer the whole group.
 */
export function useLayerImage() {
  return useMenuMutation(({ optionId, file }: { optionId: string; file: File | null }) =>
    file ? menuUpload<ModifierGroup>(`/menu/modifier-options/${optionId}/layer-image`, file) : menuSend<ModifierGroup>("delete", `/menu/modifier-options/${optionId}/layer-image`),
  );
}
