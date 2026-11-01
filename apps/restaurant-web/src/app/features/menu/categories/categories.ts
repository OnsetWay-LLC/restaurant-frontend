import {
  menuGet,
  menuSend,
  menuUpload,
  useMenuMutation,
  useMenuQuery,
  type Names,
  type ScheduleWindow,
} from "../menu-common";

/*
 * ==========================================
 * MENU CATEGORIES (MNU v1.1 §3, v2.0 §2.1, §2.5)
 * ==========================================
 *
 * A tree of up to 3 levels. The parent and the
 * branch are chosen when creating; PATCH takes
 * only names, order and status.
 */
export const MAX_DEPTH = 3;

export interface Category {
  id: string;
  branch_id: string | null;
  parent_category_id: string | null;
  name: string;
  names?: Names;
  level: number;
  sort_order: number;
  status: "active" | "inactive";
  item_count: number;
  has_image?: boolean;
  image_url?: string | null;
  children: Category[];
}

export function flattenCategories(tree: readonly Category[]): Category[] {
  return tree.flatMap((category) => [category, ...flattenCategories(category.children ?? [])]);
}

/*
 * Who can have a child: active, not yet at the
 * deepest level, and the same branch rule as the
 * server (a child of a branch's category stays
 * in that branch).
 */
export function parentChoices(tree: readonly Category[], branchId: string | null): Category[] {
  return flattenCategories(tree).filter((category) => category.status === "active" && category.level < MAX_DEPTH && (category.branch_id === null || category.branch_id === branchId));
}

/*
 * Move up or down among its siblings; the whole
 * sibling group gets fresh order numbers. null =
 * already at that end.
 */
export function moveCategory(tree: readonly Category[], id: string, direction: -1 | 1): { id: string; sort_order: number }[] | null {
  const row = flattenCategories(tree).find((category) => category.id === id);

  if (!row) return null;

  const parent = row.parent_category_id ? flattenCategories(tree).find((category) => category.id === row.parent_category_id) : null;
  const siblings = [...(parent ? parent.children : tree)].sort((a, b) => a.sort_order - b.sort_order);
  const at = siblings.findIndex((category) => category.id === id);
  const to = at + direction;

  if (to < 0 || to >= siblings.length) return null;

  const moved = siblings[at];
  const other = siblings[to];

  if (!moved || !other) return null;

  siblings[at] = other;
  siblings[to] = moved;

  return siblings.map((category, index) => ({ id: category.id, sort_order: index }));
}

export function useCategories(enabled = true) {
  return useMenuQuery(["categories"], () => menuGet<Category[]>("/menu/categories", { include_inactive: true }), enabled);
}

export function useSaveCategory() {
  return useMenuMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) =>
    id ? menuSend<Category>("patch", `/menu/categories/${id}`, body) : menuSend<Category>("post", "/menu/categories", body),
  );
}

export function useReorderCategories() {
  return useMenuMutation((items: { id: string; sort_order: number }[]) => menuSend<{ updated: number }>("patch", "/menu/categories/reorder", { items }));
}

export function useDeleteCategory() {
  return useMenuMutation((id: string) => menuSend<void>("delete", `/menu/categories/${id}`));
}

export function useCategoryImage() {
  return useMenuMutation(({ id, file }: { id: string; file: File | null }) => (file ? menuUpload<Category>(`/menu/categories/${id}/image`, file) : menuSend<Category>("delete", `/menu/categories/${id}/image`)));
}

export function useCategorySchedule(id: string, enabled: boolean) {
  return useMenuQuery(["categories", id, "schedule"], () => menuGet<{ windows: ScheduleWindow[]; source?: string }>(`/menu/categories/${id}/availability-schedule`), enabled);
}

export function useSaveCategorySchedule() {
  return useMenuMutation(({ id, windows }: { id: string; windows: ScheduleWindow[] }) => menuSend<unknown>("put", `/menu/categories/${id}/availability-schedule`, { windows }));
}
