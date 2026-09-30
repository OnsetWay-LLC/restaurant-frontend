import type {
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * TREE LIST
 * ==========================================
 *
 *  ● Piece                     base
 *  └─● Box      = 24 pieces      ⋯
 *    └─● Carton = 10 boxes       ⋯
 *
 * A read-only hierarchy (e.g. an item's
 * units: carton → box → piece). Each row
 * sits under its parent with a connector;
 * works right-to-left too.
 *
 * Nodes are given flat with a parentId; the
 * order among siblings is kept. A node whose
 * parent is missing is shown as a root.
 */
export interface TreeListNode {
  id: string;

  parentId: string | null;

  /*
   * The row itself (icon, text…).
   */
  content: ReactNode;

  /*
   * Right-hand side (badges, a ⋯ menu).
   */
  aside?: ReactNode;

  /*
   * Highlight (e.g. the base unit).
   */
  emphasis?: boolean;
}

export interface TreeListProps {
  nodes: readonly TreeListNode[];

  "aria-label": string;

  className?: string;
}

interface FlatRow {
  node: TreeListNode;
  depth: number;
  isLast: boolean;
}

/*
 * Depth-first order with each node's depth
 * (exported for tests).
 */
export function flattenTree(nodes: readonly TreeListNode[]): FlatRow[] {
  const ids = new Set(nodes.map((node) => node.id));

  const children = new Map<string | null, TreeListNode[]>();

  for (const node of nodes) {
    const parent = node.parentId && ids.has(node.parentId) ? node.parentId : null;

    children.set(parent, [...(children.get(parent) ?? []), node]);
  }

  const rows: FlatRow[] = [];
  const seen = new Set<string>();

  function walk(parent: string | null, depth: number) {
    const list = children.get(parent) ?? [];

    list.forEach((node, index) => {
      if (seen.has(node.id)) {
        return;
      }

      seen.add(node.id);
      rows.push({ node, depth, isLast: index === list.length - 1 });
      walk(node.id, depth + 1);
    });
  }

  walk(null, 0);

  return rows;
}

const STEP_REM = 1.75;

export function TreeList({
  nodes,
  "aria-label": ariaLabel,
  className,
}: TreeListProps) {
  const rows = flattenTree(nodes);

  return (
    <ul
      aria-label={ariaLabel}
      className={cn(
        `
          divide-y
          divide-table-divider
          overflow-hidden
          rounded-card
          border
          border-border
          bg-surface
        `,
        className,
      )}
    >
      {rows.map(({ node, depth }) => (
        <li
          key={node.id}
          className={cn(
            `
              relative
              flex
              items-center
              gap-3
              py-3
              pe-3
              transition-colors
              hover:bg-table-row-hover
            `,
            node.emphasis && "bg-brand-soft/60",
          )}
          style={{
            paddingInlineStart: `${0.875 + depth * STEP_REM}rem`,
          }}
        >
          {depth > 0 && (
            <span
              aria-hidden="true"
              className="
                pointer-events-none
                absolute
                top-0
                h-1/2
                w-4
                rounded-es-lg
                border-b-2
                border-s-2
                border-brand-primary/30
              "
              style={{
                insetInlineStart: `${0.875 + (depth - 1) * STEP_REM + 0.6}rem`,
              }}
            />
          )}

          <div className="min-w-0 flex-1">{node.content}</div>

          {node.aside && (
            <div className="flex shrink-0 items-center gap-2">{node.aside}</div>
          )}
        </li>
      ))}
    </ul>
  );
}
