/*
 * ==========================================
 * HIERARCHICAL PERIOD CLOSE — LOGIC (Z2 §4)
 * ==========================================
 *
 * Children close first, then their parent,
 * the head office last (= the company period).
 */
export type ClosureStatus = "open" | "closed" | "reopened";

export interface PeriodClosure {
  id: string;
  period_id: string;
  fiscal_year?: number;
  period_number?: number;
  start_date?: string;
  end_date?: string;
  branch_id: string | null;
  branch_name?: string | null;
  is_head_office?: boolean;
  status: ClosureStatus | string;
  closed_at?: string | null;
  close_note?: string | null;
  pending_overridden?: boolean;
  reopened_at?: string | null;
  reopen_reason?: string | null;
  reopen_expected_close_date?: string | null;
  reopen_count?: number;
  window_no?: number;
  overdue?: boolean;
}

export interface ClosureNode extends PeriodClosure {
  parent_branch_id?: string | null;
  open_children?: number;
  can_close?: boolean;
  children?: ClosureNode[];
}

export interface FlatNode {
  node: ClosureNode;
  depth: number;
}

export const CLOSURE_TONE: Record<ClosureStatus, "neutral" | "success" | "warning"> = {
  open: "neutral",
  closed: "success",
  reopened: "warning",
};

export const closureTone = (status: string) => CLOSURE_TONE[status as ClosureStatus] ?? "neutral";

export const closureStatusKey = (status: string) => (status in CLOSURE_TONE ? status : "open");

/*
 * The tree may come bare, as {items} or as
 * {tree}; a flat list with parent_branch_id is
 * nested here.
 */
export function treeOf(data: unknown): ClosureNode[] {
  const rows: ClosureNode[] = Array.isArray(data)
    ? (data as ClosureNode[])
    : data && typeof data === "object"
      ? (((data as { items?: unknown; tree?: unknown }).items ?? (data as { tree?: unknown }).tree ?? []) as ClosureNode[])
      : [];

  if (!Array.isArray(rows)) return [];

  if (rows.some((row) => Array.isArray(row.children) && row.children.length > 0)) return rows;

  const ids = new Set(rows.map((row) => row.branch_id));
  const byParent = new Map<string, ClosureNode[]>();
  const roots: ClosureNode[] = [];

  for (const row of rows) {
    const parent = row.parent_branch_id;

    if (parent && ids.has(parent)) {
      byParent.set(parent, [...(byParent.get(parent) ?? []), row]);
    } else {
      roots.push(row);
    }
  }

  const attach = (row: ClosureNode): ClosureNode => ({ ...row, children: (byParent.get(row.branch_id ?? "") ?? []).map(attach) });

  return roots.map(attach);
}

export function flattenTree(nodes: readonly ClosureNode[], depth = 0): FlatNode[] {
  return nodes.flatMap((node) => [{ node, depth }, ...flattenTree(node.children ?? [], depth + 1)]);
}

export function canCloseNode(node: ClosureNode): boolean {
  if (node.status === "closed") return false;

  if (typeof node.can_close === "boolean") return node.can_close;

  return (node.open_children ?? 0) === 0;
}

export const canReopenNode = (node: ClosureNode) => node.status === "closed";

export function reopenProblem(values: { reason: string; expected: string }, today: string, maxDays: number): string | null {
  if (values.reason.trim().length < 3) return "branchClose.errors.reason";

  if (!values.expected) return "branchClose.errors.date";

  if (values.expected < today) return "branchClose.errors.date";

  const limit = new Date(`${today}T00:00:00Z`);

  limit.setUTCDate(limit.getUTCDate() + maxDays);

  if (values.expected > limit.toISOString().slice(0, 10)) return "branchClose.errors.date";

  return null;
}

/*
 * Names out of an error list (children[] /
 * parents[] / branches[]): only names, never ids.
 */
export function namesOf(rows: unknown): string[] {
  if (!Array.isArray(rows)) return [];

  return rows
    .map((row) => (row && typeof row === "object" ? ((row as { branch_name?: unknown; name?: unknown }).branch_name ?? (row as { name?: unknown }).name) : null))
    .filter((name): name is string => typeof name === "string" && name.length > 0);
}
