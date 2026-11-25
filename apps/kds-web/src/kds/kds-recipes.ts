import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  asList,
} from "./kds-api";

/*
 * ==========================================
 * RECIPES ON THE KITCHEN SCREEN (2026-11-17)
 * ==========================================
 *
 * The cook opens a dish's approved recipe from
 * the ticket (quantities × the order) or from
 * the recipe book (by branch): ingredients,
 * preparation steps, plating, vessel, times,
 * portion and photo.
 *
 * Asked from the backend: GET
 * /kds/items/:id/recipe and GET
 * /kds/recipe-book (kitchen permission,
 * scaled, steps). Until they exist this reads
 * the recipes API (rcp.recipe.view), so it
 * already works where the kitchen user may
 * read recipes; otherwise it says why.
 */
export type Names = Record<string, string | null | undefined>;

export interface KitchenIngredient {
  name: string;
  qty: number;
  unit: string;
  optional: boolean;
  notes: string | null;
}

export interface KitchenRecipe {
  id: string;
  name: string;
  type: "menu" | "prep";
  branchName: string | null;

  /*
   * What one recipe makes (1 plate, 5 kg).
   */
  yieldQty: number;
  yieldUnit: string;
  portion: { size: string; unit: string; min: string | null; max: string | null } | null;
  ingredients: KitchenIngredient[];
  photoUrl: string | null;
  plating: Names;
  steps: Names | null;
  vessel: string | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  versionNo: number | null;
}

export interface RecipeBookRow {
  id: string;
  name: string;
  names: Names | null;
  type: "menu" | "prep";
  branchId: string | null;
  branchName: string | null;
  sourceId: string | null;
  forName: string | null;
}

export type RecipeProblem = "none" | "denied" | "notApproved" | "failed";

const client = () => getApiClient();

const num = (value: unknown, fallback = 0) => {
  const n = typeof value === "number" ? value : Number(value);

  return Number.isFinite(n) ? n : fallback;
};

const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

const names = (value: unknown): Names | null => (value && typeof value === "object" ? (value as Names) : null);

export function pickName(value: Names | null | undefined, language: string, fallback = ""): string {
  if (!value) return fallback;

  return value[language] ?? value.ar ?? value.en ?? Object.values(value).find(Boolean) ?? fallback;
}

/*
 * Ingredients for `count` dishes (or batches):
 * the recipe's quantities × count ÷ what one
 * recipe makes.
 */
export function scaleIngredients(recipe: Pick<KitchenRecipe, "ingredients" | "yieldQty">, count: number): KitchenIngredient[] {
  const factor = recipe.yieldQty > 0 ? count / recipe.yieldQty : count;

  return recipe.ingredients.map((line) => ({ ...line, qty: Math.round(line.qty * factor * 1000) / 1000 }));
}

/*
 * Steps from the new field (one per line, or
 * numbered) in the reader's language.
 */
export function stepsOf(recipe: Pick<KitchenRecipe, "steps">, language: string): string[] {
  const textValue = pickName(recipe.steps, language);

  return textValue
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\d+[.)-]\s*/, "").trim())
    .filter(Boolean);
}

function fromApi(detail: Record<string, unknown>, card: Record<string, unknown> | null): KitchenRecipe {
  const version = (detail.current_version ?? detail.version ?? {}) as Record<string, unknown>;
  const lines = asList<Record<string, unknown>>(version.ingredients ?? detail.ingredients);
  const portionSize = str(version.portion_size ?? card?.portion_size);

  return {
    id: String(detail.id ?? ""),
    name: str(detail.name) ?? "",
    type: detail.recipe_type === "prep" ? "prep" : "menu",
    branchName: str(detail.branch_name),
    yieldQty: num(version.yield_qty ?? card?.yield_qty, 1) || 1,
    yieldUnit: str(version.yield_uom_code ?? card?.yield_uom_code) ?? "",
    portion: portionSize
      ? {
          size: portionSize,
          unit: str(version.portion_uom_code ?? card?.portion_uom_code) ?? "",
          min: str(version.portion_min ?? card?.portion_min),
          max: str(version.portion_max ?? card?.portion_max),
        }
      : null,
    ingredients: lines
      .sort((a, b) => num(a.sort_order) - num(b.sort_order))
      .map((line) => ({
        name: str(line.item_name) ?? "",
        qty: num(line.net_qty ?? line.qty),
        unit: str(line.uom_code ?? line.unit) ?? "",
        optional: Boolean(line.is_optional),
        notes: str(line.notes),
      })),
    photoUrl: str(card?.photo_url),
    plating: names(card?.plating_instructions) ?? { ar: str(card?.plating_instructions_ar), en: str(card?.plating_instructions_en) },
    steps: names(card?.preparation_steps ?? detail.preparation_steps),
    vessel: str(card?.serving_vessel),
    prepMinutes: card?.prep_time_minutes === null || card?.prep_time_minutes === undefined ? null : num(card.prep_time_minutes),
    cookMinutes: card?.cook_time_minutes === null || card?.cook_time_minutes === undefined ? null : num(card.cook_time_minutes),
    versionNo: version.version_no === undefined ? null : num(version.version_no),
  };
}

const missing = (error: unknown) => [404, 405, 501].includes(toApiError(error).status ?? 0);

export function problemOf(error: unknown): RecipeProblem {
  return toApiError(error).status === 403 ? "denied" : "failed";
}

/*
 * One recipe by id (approved version + card).
 */
export async function loadRecipe(recipeId: string): Promise<KitchenRecipe> {
  const { data: detail } = await client().get<Record<string, unknown>>(`/recipes/${recipeId}`);

  if (!detail.current_version) throw Object.assign(new Error("RECIPE_NOT_APPROVED"), { kitchenProblem: "notApproved" as const });

  const card = await client()
    .get<Record<string, unknown>>(`/recipes/${recipeId}/spec-card`)
    .then((response) => response.data)
    .catch(() => null);

  return fromApi(detail, card);
}

/*
 * The recipe of a dish on a ticket. The kitchen
 * endpoint first; else by the item's recipe or
 * menu item; else by its name.
 */
export async function loadItemRecipe(item: { id: string; name: string; menu_item_id?: string | null; recipe_id?: string | null }, branchId: string): Promise<KitchenRecipe | null> {
  try {
    const { data } = await client().get<Record<string, unknown>>(`/kds/items/${item.id}/recipe`);

    return fromApi(data, (data.spec_card as Record<string, unknown>) ?? data);
  } catch (error) {
    if (!missing(error)) throw error;
  }

  if (item.recipe_id) return loadRecipe(item.recipe_id);

  /*
   * No branch filter here: `branch_id=<uuid>`
   * returns only that branch's copies, not the
   * head office recipes it uses. The copy is
   * preferred below.
   */
  const params: Record<string, string> = { recipe_type: "menu", status: "active" };

  if (item.menu_item_id) params.menu_item_id = item.menu_item_id;
  else params.search = item.name;

  const rows = asList<Record<string, unknown>>((await client().get<unknown>("/recipes", { params })).data).filter(
    (row) => row.current_version_id !== null && (row.branch_id === null || row.branch_id === undefined || row.branch_id === branchId),
  );
  const wanted = item.name.trim();
  const match =
    rows.find((row) => item.menu_item_id && row.menu_item_id === item.menu_item_id && row.branch_id === branchId) ??
    rows.find((row) => item.menu_item_id && row.menu_item_id === item.menu_item_id) ??
    rows.find((row) => row.branch_id === branchId && (str(row.menu_item_name)?.trim() === wanted || str(row.name)?.trim() === wanted)) ??
    rows.find((row) => str(row.menu_item_name)?.trim() === wanted || str(row.name)?.trim() === wanted) ??
    null;

  return match ? loadRecipe(String(match.id)) : null;
}

/*
 * Approved recipes for a branch: the
 * restaurant's, with the branch's own copy in
 * place of the one it copies.
 */
export function bookFor(rows: readonly RecipeBookRow[], branchId: string): RecipeBookRow[] {
  const copied = new Set(rows.filter((row) => row.branchId === branchId && row.sourceId).map((row) => row.sourceId));

  return rows.filter((row) => (row.branchId === null || row.branchId === branchId) && !copied.has(row.id));
}

export async function listRecipeBook(branchId: string): Promise<RecipeBookRow[]> {
  let raw: Record<string, unknown>[];

  try {
    raw = asList<Record<string, unknown>>((await client().get<unknown>("/kds/recipe-book", { params: { branch_id: branchId } })).data);
  } catch (error) {
    if (!missing(error)) throw error;

    /*
     * The head office recipes the branch uses,
     * plus the branch's own copies
     * (`branch_id=<uuid>` alone returns only
     * the copies).
     */
    const [headOffice, copies] = await Promise.all([
      client().get<unknown>("/recipes", { params: { status: "active", branch_id: "head_office" } }),
      client().get<unknown>("/recipes", { params: { status: "active", branch_id: branchId } }),
    ]);

    raw = [...asList<Record<string, unknown>>(headOffice.data), ...asList<Record<string, unknown>>(copies.data)];
  }

  const rows = raw
    .filter((row) => row.current_version_id !== null)
    .map((row) => ({
      id: String(row.id ?? ""),
      name: str(row.name) ?? "",
      names: names(row.names),
      type: row.recipe_type === "prep" ? ("prep" as const) : ("menu" as const),
      branchId: str(row.branch_id),
      branchName: str(row.branch_name),
      sourceId: str(row.source_recipe_id),
      forName: str(row.menu_item_name) ?? str(row.output_item_name),
    }));

  return bookFor(rows, branchId);
}
