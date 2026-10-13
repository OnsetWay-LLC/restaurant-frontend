import type {
  CSSProperties,
  ReactNode,
} from "react";

import {
  Ban,
  Check,
  Minus,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  Badge,
} from "../../components/badge";

import {
  Checkbox,
} from "../../components/checkbox";

import {
  Collapsible,
} from "../../components/collapsible";

export type PermissionMatrixState =
  | "none"
  | "allow"
  | "deny";

export interface PermissionMatrixCell {
  /*
   * The permission code.
   */
  id: string;

  /*
   * The action, e.g. "View".
   */
  label: string;

  state: PermissionMatrixState;

  /*
   * Granted by a parent role (shown, not
   * editable as such).
   */
  inherited?: "allow" | "deny" | null;

  /*
   * Tooltip: readable name, code…
   */
  hint?: string;
}

export interface PermissionMatrixRow {
  key: string;

  label: ReactNode;

  description?: ReactNode;

  /*
   * Keyed by column key. Missing = this
   * action does not exist for the row.
   */
  cells: Partial<Record<string, PermissionMatrixCell>>;

  /*
   * Actions outside the standard columns
   * (freeze, revoke…), shown as chips.
   */
  extra: PermissionMatrixCell[];
}

export interface PermissionMatrixGroup {
  key: string;

  label: ReactNode;

  icon?: ReactNode;

  /*
   * A note under the group's title (e.g. "only
   * works when given for the whole restaurant").
   */
  note?: ReactNode;

  rows: PermissionMatrixRow[];
}

export interface PermissionMatrixColumn {
  key: string;

  label: ReactNode;
}

export interface PermissionMatrixLabels {
  resource: ReactNode;

  extraColumn: ReactNode;

  allow: string;

  deny: string;

  none: string;

  inherited: string;

  selectAll: string;

  /*
   * "3 of 8"
   */
  count: (on: number, total: number) => string;
}

export interface PermissionMatrixProps {
  columns: PermissionMatrixColumn[];

  groups: PermissionMatrixGroup[];

  labels: PermissionMatrixLabels;

  mode?: "view" | "edit";

  /*
   * Edit mode: also offer "deny" (advanced).
   */
  allowDeny?: boolean;

  /*
   * Edit mode: set these permissions.
   */
  onChange?: (ids: string[], state: PermissionMatrixState) => void;

  /*
   * Open every group (e.g. while searching).
   */
  expandAll?: boolean;

  className?: string;
}

/*
 * ==========================================
 * PERMISSION MATRIX
 * ==========================================
 *
 * Permissions as a grid: one row per thing
 * (Branches, Users, Stock movements…), one
 * column per action (View, Add, Edit), plus
 * chips for special actions. Grouped by area
 * in collapsible sections.
 *
 * - view: ✓ allowed, ⊘ denied, — not given,
 *   dashed = inherited from a parent role
 * - edit: each cell is a toggle
 *   (none → allow → [deny] → none) and each
 *   group has "Select all"
 *
 * Knows nothing about the domain: the app
 * builds the rows (and their labels).
 * Phones: the columns stack under each row.
 */
export function PermissionMatrix({
  columns,
  groups,
  labels,
  mode = "view",
  allowDeny = false,
  onChange,
  expandAll = false,
  className,
}: PermissionMatrixProps) {
  const gridStyle = {
    "--pm-cols": `minmax(0, 1fr) repeat(${columns.length}, 5.5rem) minmax(0, 15rem)`,
  } as CSSProperties;

  return (
    <div className={cn("space-y-3", className)}>
      {groups.map((group) => {
        const cells = groupCells(group);

        const allowed =
          cells.filter(
            (cell) =>
              cell.state === "allow",
          ).length;

        return (
          <Collapsible
            key={`${group.key}${expandAll ? ":open" : ""}`}
            defaultOpen={
              expandAll ||
              groups.length <= 2
            }
            title={
              <span className="inline-flex items-center gap-2">
                {group.icon && (
                  <span
                    aria-hidden="true"
                    className="inline-flex text-brand-primary [&>svg]:size-4"
                  >
                    {group.icon}
                  </span>
                )}
                {group.label}
              </span>
            }
            meta={
              <Badge
                variant={
                  allowed > 0
                    ? "success"
                    : "neutral"
                }
              >
                {labels.count(
                  allowed,
                  cells.length,
                )}
              </Badge>
            }
          >
            {group.note && (
              <p className="border-b border-border bg-info/5 px-5 py-2.5 type-caption text-fg-secondary">
                {group.note}
              </p>
            )}

            {mode === "edit" && (
              <SelectAllRow
                group={group}
                label={labels.selectAll}
                onChange={onChange}
              />
            )}

            {/* Column headers (wide screens) */}
            <div
              style={gridStyle}
              className="
                hidden
                items-center
                gap-2
                border-b
                border-border
                bg-surface-muted/40
                px-5
                py-2
                type-caption
                font-medium
                text-fg-muted
                md:grid
                md:grid-cols-[var(--pm-cols)]
              "
            >
              <span>{labels.resource}</span>
              {columns.map((column) => (
                <span
                  key={column.key}
                  className="text-center"
                >
                  {column.label}
                </span>
              ))}
              <span>{labels.extraColumn}</span>
            </div>

            <ul className="divide-y divide-border">
              {group.rows.map((row) => (
                <li
                  key={row.key}
                  style={gridStyle}
                  className="
                    grid
                    gap-3
                    px-5
                    py-3
                    md:grid-cols-[var(--pm-cols)]
                    md:items-center
                    md:gap-2
                  "
                >
                  <div className="min-w-0">
                    <p className="type-body-sm font-medium text-fg">
                      {row.label}
                    </p>
                    {row.description && (
                      <p className="type-caption text-fg-muted">
                        {row.description}
                      </p>
                    )}
                  </div>

                  {/* Standard actions */}
                  <div className="contents max-md:flex max-md:flex-wrap max-md:gap-2">
                    {columns.map((column) => {
                      const cell =
                        row.cells[column.key];

                      return (
                        <div
                          key={column.key}
                          className="
                            flex
                            items-center
                            gap-2
                            max-md:rounded-input
                            max-md:border
                            max-md:border-border
                            max-md:px-2
                            max-md:py-1
                            md:justify-center
                          "
                        >
                          <span className="type-caption text-fg-secondary md:hidden">
                            {column.label}
                          </span>

                          {cell ? (
                            <CellToggle
                              cell={cell}
                              rowName={rowName(row)}
                              mode={mode}
                              allowDeny={allowDeny}
                              labels={labels}
                              onChange={onChange}
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="inline-flex size-9 items-center justify-center text-fg-muted/40"
                            >
                              <Minus className="size-3.5" />
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Special actions */}
                  <div className="flex flex-wrap gap-1.5">
                    {row.extra.map((cell) => (
                      <CellChip
                        key={cell.id}
                        cell={cell}
                        rowName={rowName(row)}
                        mode={mode}
                        allowDeny={allowDeny}
                        labels={labels}
                        onChange={onChange}
                      />
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </Collapsible>
        );
      })}

      <Legend labels={labels} />
    </div>
  );
}

/*
 * The row's name for screen readers
 * ("Branches — View: Allowed").
 */
function rowName(
  row: PermissionMatrixRow,
): string {
  return typeof row.label === "string"
    ? row.label
    : row.key;
}

function groupCells(
  group: PermissionMatrixGroup,
): PermissionMatrixCell[] {
  return group.rows.flatMap((row) => [
    ...Object.values(row.cells).filter(
      (cell): cell is PermissionMatrixCell => Boolean(cell),
    ),
    ...row.extra,
  ]);
}

function nextState(
  state: PermissionMatrixState,
  allowDeny: boolean,
): PermissionMatrixState {
  if (state === "none") {
    return "allow";
  }

  if (state === "allow") {
    return allowDeny ? "deny" : "none";
  }

  return "none";
}

function describe(
  rowName: string,
  cell: PermissionMatrixCell,
  labels: PermissionMatrixLabels,
): string {
  return `${rowName} — ${cell.label}: ${stateLabel(cell, labels)}`;
}

function stateLabel(
  cell: PermissionMatrixCell,
  labels: PermissionMatrixLabels,
): string {
  if (cell.state === "allow") {
    return labels.allow;
  }

  if (cell.state === "deny") {
    return labels.deny;
  }

  if (cell.inherited) {
    return `${labels.inherited} (${
      cell.inherited === "allow"
        ? labels.allow
        : labels.deny
    })`;
  }

  return labels.none;
}

/*
 * The look of a state, shared by the square
 * cells and the chips.
 */
function stateClasses(
  cell: PermissionMatrixCell,
): string {
  if (cell.state === "allow") {
    return "border-success/40 bg-success/15 text-success";
  }

  if (cell.state === "deny") {
    return "border-danger/40 bg-danger/10 text-danger";
  }

  if (cell.inherited === "allow") {
    return "border-dashed border-success/50 text-success/80";
  }

  if (cell.inherited === "deny") {
    return "border-dashed border-danger/50 text-danger/80";
  }

  return "border-border text-fg-muted";
}

function StateIcon({
  cell,
}: {
  cell: PermissionMatrixCell;
}) {
  const effective =
    cell.state !== "none"
      ? cell.state
      : cell.inherited ?? "none";

  if (effective === "allow") {
    return <Check aria-hidden="true" className="size-4" />;
  }

  if (effective === "deny") {
    return <Ban aria-hidden="true" className="size-4" />;
  }

  return null;
}

function CellToggle({
  cell,
  rowName,
  mode,
  allowDeny,
  labels,
  onChange,
}: {
  cell: PermissionMatrixCell;
  rowName: string;
  mode: "view" | "edit";
  allowDeny: boolean;
  labels: PermissionMatrixLabels;
  onChange?: (ids: string[], state: PermissionMatrixState) => void;
}) {
  const description =
    describe(rowName, cell, labels);

  const classes = cn(
    `
      inline-flex
      size-9
      items-center
      justify-center
      rounded-input
      border
      transition-colors
    `,
    stateClasses(cell),
  );

  if (mode === "view") {
    return (
      <span
        role="img"
        aria-label={description}
        title={cell.hint ? `${description} · ${cell.hint}` : description}
        className={classes}
      >
        <StateIcon cell={cell} />
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-label={description}
      title={cell.hint ? `${description} · ${cell.hint}` : description}
      onClick={() =>
        onChange?.(
          [cell.id],
          nextState(cell.state, allowDeny),
        )
      }
      className={cn(
        classes,
        `
          hover:border-brand-primary
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-focus-ring
        `,
      )}
    >
      <StateIcon cell={cell} />
    </button>
  );
}

function CellChip({
  cell,
  rowName,
  mode,
  allowDeny,
  labels,
  onChange,
}: {
  cell: PermissionMatrixCell;
  rowName: string;
  mode: "view" | "edit";
  allowDeny: boolean;
  labels: PermissionMatrixLabels;
  onChange?: (ids: string[], state: PermissionMatrixState) => void;
}) {
  const description =
    describe(rowName, cell, labels);

  const classes = cn(
    `
      inline-flex
      min-h-8
      items-center
      gap-1
      rounded-chip
      border
      px-2.5
      type-caption
      font-medium
    `,
    stateClasses(cell),
  );

  const content = (
    <>
      <StateIcon cell={cell} />
      {cell.label}
    </>
  );

  if (mode === "view") {
    return (
      <span
        aria-label={description}
        title={cell.hint ?? description}
        className={classes}
      >
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-label={description}
      title={cell.hint ?? description}
      onClick={() =>
        onChange?.(
          [cell.id],
          nextState(cell.state, allowDeny),
        )
      }
      className={cn(
        classes,
        `
          hover:border-brand-primary
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-focus-ring
        `,
      )}
    >
      {content}
    </button>
  );
}

/*
 * "Select all" for a group. Checking gives
 * every action that is not explicitly
 * denied; unchecking removes the allowed
 * ones (explicit denies stay).
 */
function SelectAllRow({
  group,
  label,
  onChange,
}: {
  group: PermissionMatrixGroup;
  label: string;
  onChange?: (ids: string[], state: PermissionMatrixState) => void;
}) {
  const cells =
    groupCells(group).filter(
      (cell) => cell.state !== "deny",
    );

  const allowed =
    cells.filter(
      (cell) => cell.state === "allow",
    ).length;

  const checked =
    cells.length > 0 &&
    allowed === cells.length
      ? true
      : allowed > 0
        ? "indeterminate"
        : false;

  const id =
    `pm-all-${group.key}`;

  return (
    <label
      htmlFor={id}
      className="
        flex
        cursor-pointer
        items-center
        gap-3
        border-b
        border-border
        px-5
        py-2.5
        type-body-sm
        font-medium
        text-fg-secondary
      "
    >
      <Checkbox
        id={id}
        checked={checked}
        disabled={cells.length === 0}
        onCheckedChange={(value) =>
          onChange?.(
            cells.map((cell) => cell.id),
            value === true
              ? "allow"
              : "none",
          )
        }
      />
      {label}
    </label>
  );
}

function Legend({
  labels,
}: {
  labels: PermissionMatrixLabels;
}) {
  const sample = (
    state: PermissionMatrixState,
    inherited?: "allow",
  ): PermissionMatrixCell => ({
    id: "",
    label: "",
    state,
    inherited,
  });

  const items: [PermissionMatrixCell, string][] = [
    [sample("allow"), labels.allow],
    [sample("deny"), labels.deny],
    [sample("none", "allow"), labels.inherited],
    [sample("none"), labels.none],
  ];

  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 px-1 type-caption text-fg-secondary">
      {items.map(([cell, text]) => (
        <li
          key={text}
          className="inline-flex items-center gap-2"
        >
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex size-5 items-center justify-center rounded-[0.375rem] border [&>svg]:size-3",
              stateClasses(cell),
            )}
          >
            <StateIcon cell={cell} />
          </span>
          {text}
        </li>
      ))}
    </ul>
  );
}
