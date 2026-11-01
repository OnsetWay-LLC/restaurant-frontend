import {
  menuGet,
  menuSend,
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

  return { key: `option-${optionSeq}`, names: {}, price: "0", isDefault: false, active: true };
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
      .map((option) => ({ key: option.id, id: option.id, names: option.names ?? { [primary]: option.name }, price: String(Number(option.price_delta)), isDefault: Boolean(option.is_default), active: option.status === "active" })),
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
  }

  return null;
}

export function createBody(values: GroupValues) {
  return {
    names: namesBody(values.names),
    min_select: Number(values.min),
    max_select: Number(values.max),
    is_required: values.required,
    options: values.options.map((option, index) => ({ names: namesBody(option.names), price_delta: priceOf(option.price), is_default: option.isDefault, sort_order: index })),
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
      added.push({ names: namesBody(option.names), price_delta: priceOf(option.price), is_default: option.isDefault, sort_order: index });

      return;
    }

    const old = before.options.find((row) => row.id === option.id);

    if (!old) return;

    const optionNames = namesBody(option.names, old.names);
    const body: Record<string, unknown> = {
      ...(Object.keys(optionNames).length ? { names: optionNames } : {}),
      ...(priceOf(option.price) !== priceOf(old.price) ? { price_delta: priceOf(option.price) } : {}),
      ...(option.isDefault !== old.isDefault ? { is_default: option.isDefault } : {}),
      ...(option.active !== old.active ? { status: option.active ? "active" : "inactive" } : {}),
      ...(before.options.indexOf(old) !== index ? { sort_order: index } : {}),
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
