import {
  useState,
  type ReactNode,
} from "react";

import {
  ChevronRight,
} from "lucide-react";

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
 * A hierarchy (an item's units, a chart of
 * accounts…). Each row sits under its parent
 * with a connector; works right-to-left too.
 *
 * Nodes are given flat with a parentId; the
 * order among siblings is kept. A node whose
 * parent is missing is shown as a root.
 *
 * `collapsible`: rows with children get a ›
 * button to fold / unfold them (deeper than
 * `defaultExpandedDepth` start folded).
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

export interface TreeListCollapse {
  /*
   * Rows at this depth or deeper start
   * folded (0 = everything folded). Default:
   * everything open.
   */
  defaultExpandedDepth?: number;

  /*
   * Screen-reader names of the › button.
   */
  expandLabel: (node: TreeListNode) => string;

  collapseLabel: (node: TreeListNode) => string;
}

export interface TreeListProps {
  nodes: readonly TreeListNode[];

  "aria-label": string;

  collapsible?: TreeListCollapse;

  className?: string;
}

interface FlatRow {
  node: TreeListNode;
  depth: number;
  isLast: boolean;
  hasChildren: boolean;

  /*
   * Ids of every ancestor (nearest first).
   */
  ancestors: string[];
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

  function walk(parent: string | null, depth: number, ancestors: string[]) {
    const list = children.get(parent) ?? [];

    list.forEach((node, index) => {
      if (seen.has(node.id)) {
        return;
      }

      seen.add(node.id);
      rows.push({
        node,
        depth,
        isLast: index === list.length - 1,
        hasChildren: (children.get(node.id) ?? []).length > 0,
        ancestors,
      });
      walk(node.id, depth + 1, [node.id, ...ancestors]);
    });
  }

  walk(null, 0, []);

  return rows;
}

/*
 * The rows to show when some are folded
 * (exported for tests).
 */
export function visibleRows(rows: readonly FlatRow[], folded: ReadonlySet<string>): FlatRow[] {
  return rows.filter((row) => !row.ancestors.some((id) => folded.has(id)));
}

const STEP_REM = 1.75;

export function TreeList({
  nodes,
  "aria-label": ariaLabel,
  collapsible,
  className,
}: TreeListProps) {
  const rows = flattenTree(nodes);

  const [folded, setFolded] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        collapsible && collapsible.defaultExpandedDepth !== undefined
          ? rows
              .filter(
                (row) =>
                  row.hasChildren && row.depth >= (collapsible.defaultExpandedDepth ?? 0),
              )
              .map((row) => row.node.id)
          : [],
      ),
  );

  const shown = collapsible ? visibleRows(rows, folded) : rows;

  const toggle = (id: string) =>
    setFolded((current) => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });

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
      {shown.map(({ node, depth, hasChildren }) => {
        const isOpen = !folded.has(node.id);

        return (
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

            {collapsible &&
              (hasChildren ? (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={
                    isOpen ? collapsible.collapseLabel(node) : collapsible.expandLabel(node)
                  }
                  onClick={() => toggle(node.id)}
                  className="
                    relative
                    inline-flex
                    size-7
                    shrink-0
                    items-center
                    justify-center
                    rounded-full
                    text-fg-secondary
                    transition-colors
                    hover:bg-surface-muted
                    hover:text-fg
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-focus-ring
                  "
                >
                  <ChevronRight
                    aria-hidden="true"
                    className={cn(
                      "size-4 transition-transform rtl:-scale-x-100 motion-reduce:transition-none",
                      isOpen && "rotate-90 rtl:-rotate-90",
                    )}
                  />
                </button>
              ) : (
                <span aria-hidden="true" className="size-7 shrink-0" />
              ))}

            <div className="min-w-0 flex-1">{node.content}</div>

            {node.aside && (
              <div className="flex shrink-0 items-center gap-2">{node.aside}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
