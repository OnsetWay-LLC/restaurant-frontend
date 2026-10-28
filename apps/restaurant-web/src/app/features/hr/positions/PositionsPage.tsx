import {
  useMemo,
  useState,
} from "react";

import {
  BriefcaseBusiness,
  CirclePause,
  CirclePlay,
  GitFork,
  Network,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserRound,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  DeleteEntityDialog,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  RowActionsMenu,
  SearchBar,
  SegmentedControl,
  Select,
  Skeleton,
  StatusBadge,
  ArchivedToggle,
  TreeList,
  type DataTableColumnDef,
  type RowActionItem,
  type TreeListNode,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  useDepartments,
} from "../departments/departments.queries";

import {
  HR,
} from "../hr-permissions";

import {
  PositionFormSheet,
} from "./components/PositionFormSheet";

import {
  PositionStatusDialog,
} from "./components/PositionStatusDialog";

import {
  RestorePositionDialog,
} from "./components/RestorePositionDialog";

import {
  sortPositions,
  type PositionFormValues,
} from "./position-logic";

import {
  useAllPositions,
  useArchivedPositions,
  useOrgChart,
  useDeletePosition,
} from "./positions.queries";

import type {
  Position,
} from "./positions.types";

/*
 * ==========================================
 * POSITIONS — /hr/positions
 * ==========================================
 *
 * HR & Attendance v1.0 §3 (hr.position.view)
 *
 * Two views (?view=chart):
 * - Positions: GET /hr/positions (all pages)
 *   — title, reports to, department, grade,
 *   status; search; "Show stopped"; ⋯ Edit ·
 *   Add a position under it · Stop /
 *   Reactivate (hr.position.update)
 * - Org chart: GET /hr/org-chart?branch_id= —
 *   the tree of positions with who holds each
 */
export function PositionsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    branches,
  } =
    useBranchContext();

  const canCreate =
    useCan(HR.positionCreate);

  const canUpdate =
    useCan(HR.positionUpdate);

  const canViewDepartments =
    useCan(HR.departmentView);

  const list =
    useListUrlState([
      "view",
      "branch",
      "archived",
    ]);

  const view =
    list.filters.view === "chart"
      ? "chart"
      : "list";

  const [
    search,
    setSearch,
  ] =
    useState("");

  /*
   * After-test §A: a stopped job title is
   * archived and hidden from the list.
   * "Show archived" (archive contract):
   * ?status=archived, each with "Restore".
   */
  const showArchived =
    list.filters.archived === "1";

  const [
    restoring,
    setRestoring,
  ] =
    useState<Position | null>(null);

  const [
    deleting,
    setDeleting,
  ] =
    useState<Position | null>(null);

  const removePosition =
    useDeletePosition();

  const [
    editing,
    setEditing,
  ] =
    useState<{
      position: Position | null;
      defaults?: Partial<PositionFormValues>;
    } | null>(null);

  const [
    statusOf,
    setStatusOf,
  ] =
    useState<Position | null>(null);

  const query =
    useAllPositions();

  const archivedQuery =
    useArchivedPositions(
      showArchived &&
        view === "list",
    );

  const departmentsQuery =
    useDepartments(
      null,
      canViewDepartments,
    );

  const chart =
    useOrgChart(
      list.filters.branch ??
        null,
      view === "chart",
    );

  const positions =
    useMemo(
      () => query.data ?? [],
      [query.data],
    );

  const departments =
    useMemo(
      () => departmentsQuery.data ?? [],
      [departmentsQuery.data],
    );

  const archived =
    useMemo(
      () =>
        showArchived
          ? (archivedQuery.data ?? []).filter(
              (position) =>
                !positions.some(
                  (live) =>
                    live.id === position.id,
                ),
            )
          : [],
      [showArchived, archivedQuery.data, positions],
    );

  /*
   * Archived titles too, so "reports to"
   * still has a name.
   */
  const byId =
    useMemo(
      () =>
        new Map(
          [
            ...(archivedQuery.data ?? []),
            ...positions,
          ].map(
            (position) => [
              position.id,
              position,
            ],
          ),
        ),
      [positions, archivedQuery.data],
    );

  const departmentName =
    (departmentId: string | null) =>
      departmentId
        ? (departments.find(
            (department) =>
              department.id ===
              departmentId,
          )?.name ?? "—")
        : "—";

  const rows =
    useMemo(
      () => {
        const needle =
          search
            .trim()
            .toLocaleLowerCase();

        const matches =
          (position: Position) =>
            !needle ||
            position.title
              .toLocaleLowerCase()
              .includes(needle);

        return [
          ...sortPositions(
            positions.filter(
              (position) =>
                (showArchived ||
                  position.active) &&
                matches(position),
            ),
            locale,
          ),
          ...sortPositions(
            archived.filter(matches),
            locale,
          ),
        ];
      },
      [positions, archived, search, showArchived, locale],
    );

  const menuFor =
    (position: Position): RowActionItem[] => {
      if (!canUpdate && !canCreate) {
        return [];
      }

      if (position.archivedAt) {
        return canUpdate
          ? [
              {
                id: "restore",
                label: t("positions.restore.confirm"),
                icon: <RotateCcw />,
                onSelect: () =>
                  setRestoring(position),
              },
            ]
          : [];
      }

      const items: RowActionItem[] = [];

      if (canUpdate) {
        items.push({
          id: "edit",
          label: t("positions.actions.edit"),
          icon: <Pencil />,
          onSelect: () =>
            setEditing({
              position,
            }),
        });
      }

      if (canCreate && position.active) {
        items.push({
          id: "child",
          label: t("positions.actions.addUnder"),
          icon: <GitFork />,
          onSelect: () =>
            setEditing({
              position: null,
              defaults: {
                reportsToId:
                  position.id,
                departmentId:
                  position.departmentId ??
                  "",
              },
            }),
        });
      }

      if (canUpdate) {
        items.push(
          position.active
            ? {
                id: "stop",
                label: t("positions.actions.stop"),
                icon: <CirclePause />,
                separatorBefore: true,
                destructive: true,
                onSelect: () =>
                  setStatusOf(position),
              }
            : {
                id: "activate",
                label: t("positions.actions.activate"),
                icon: <CirclePlay />,
                separatorBefore: true,
                onSelect: () =>
                  setStatusOf(position),
              },
          {
            id: "delete",
            label: t("positions.remove.button"),
            icon: <Trash2 />,
            destructive: true,
            onSelect: () =>
              setDeleting(position),
          },
        );
      }

      return items;
    };

  const columns: DataTableColumnDef<Position>[] = [
    {
      id: "title",
      header: t("positions.fields.title"),
      cell: ({ row }) => (
        <span
          className={`type-body-sm font-semibold ${
            row.original.active
              ? "text-fg"
              : "text-fg-muted line-through"
          }`}
        >
          {row.original.title}
        </span>
      ),
    },
    {
      id: "reportsTo",
      header: t("positions.fields.reportsTo"),
      cell: ({ row }) => (
        <span className="type-body-sm text-fg-secondary">
          {row.original.reportsToId
            ? (byId.get(
                row.original.reportsToId,
              )?.title ?? "—")
            : t("positions.top")}
        </span>
      ),
    },
    {
      id: "department",
      header: t("positions.fields.department"),
      cell: ({ row }) => (
        <span className="type-body-sm text-fg-secondary">
          {departmentName(
            row.original.departmentId,
          )}
        </span>
      ),
    },
    {
      id: "grade",
      header: t("positions.fields.grade"),
      cell: ({ row }) => (
        <span className="type-body-sm tabular-nums text-fg">
          {row.original.gradeLevel ?? "—"}
        </span>
      ),
    },
    {
      id: "status",
      header: t("positions.fields.status"),
      cell: ({ row }) => (
        <StatusBadge
          status={
            row.original.active
              ? "active"
              : "inactive"
          }
        >
          {row.original.archivedAt
            ? tCommon("archived.badge")
            : t(
                row.original.active
                  ? "positions.active"
                  : "positions.stopped",
              )}
        </StatusBadge>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const menu =
          menuFor(row.original);

        return menu.length > 0 ? (
          <RowActionsMenu
            dir={i18n.dir()}
            label={t("positions.actions.for", {
              title: row.original.title,
            })}
            items={menu}
          />
        ) : null;
      },
    },
  ];

  const chartNodes: TreeListNode[] =
    (chart.data ?? []).map(
      (row) => ({
        id: row.id,
        parentId: row.parentId,
        content: (
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-2 type-body-sm font-semibold text-fg">
              {row.title}
              {row.gradeLevel !== null && (
                <Badge variant="neutral">
                  {t("positions.gradeBadge", {
                    grade: row.gradeLevel,
                  })}
                </Badge>
              )}
            </p>
            {row.employees.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {row.employees.map(
                  (employee) => (
                    <li
                      key={employee.id}
                      className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 type-caption text-fg"
                    >
                      <UserRound
                        aria-hidden="true"
                        className="size-3"
                      />
                      {employee.name}
                    </li>
                  ),
                )}
              </ul>
            ) : (
              <p className="type-caption text-fg-muted">
                {t("positions.chart.vacant")}
              </p>
            )}
          </div>
        ),
        aside: row.departmentId ? (
          <Badge>
            {departmentName(
              row.departmentId,
            )}
          </Badge>
        ) : undefined,
      }),
    );

  const newButton =
    canCreate ? (
      <Button
        onClick={() =>
          setEditing({
            position: null,
          })
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("positions.new")}
      </Button>
    ) : undefined;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("positions.title")}
        description={t(
          "positions.description",
        )}
        actions={newButton}
      />

      <div className="w-full sm:w-80">
        <SegmentedControl
          aria-label={t(
            "positions.viewLabel",
          )}
          dir={i18n.dir()}
          size="sm"
          value={view}
          onValueChange={(value) =>
            list.setFilter(
              "view",
              value === "chart"
                ? "chart"
                : null,
            )
          }
          options={[
            {
              value: "list",
              label: t("positions.views.list"),
            },
            {
              value: "chart",
              label: t("positions.views.chart"),
            },
          ]}
        />
      </div>

      {view === "list" ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-sm">
              <SearchBar
                value={search}
                onValueChange={setSearch}
                onSubmit={() => undefined}
                placeholder={t(
                  "positions.search",
                )}
                searchLabel={tCommon(
                  "composite.searchLabel",
                )}
                clearLabel={tCommon(
                  "composite.clearSearch",
                )}
              />
            </div>
            <ArchivedToggle
              checked={showArchived}
              onCheckedChange={(checked) =>
                list.setFilter(
                  "archived",
                  checked
                    ? "1"
                    : null,
                )
              }
              label={tCommon("archived.show")}
              hint={
                showArchived &&
                archivedQuery.data
                  ? `(${archivedQuery.data.length})`
                  : undefined
              }
            />
          </div>

          {query.isPending ? (
            <Skeleton className="h-64 rounded-card" />
          ) : query.isError ? (
            <div className="rounded-card border border-border bg-surface py-10">
              <ErrorState
                title={tCommon("composite.errorTitle")}
                description={tCommon(
                  "composite.errorDescription",
                )}
                retryLabel={tCommon("composite.retry")}
                onRetry={() => {
                  void query.refetch();
                }}
              />
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-card border border-border bg-surface py-10">
              <EmptyState
                icon={
                  <BriefcaseBusiness
                    aria-hidden="true"
                    className="size-6"
                  />
                }
                title={t(
                  search
                    ? "positions.noMatches"
                    : "positions.empty.title",
                )}
                description={
                  search
                    ? undefined
                    : t("positions.empty.description")
                }
                action={
                  search
                    ? undefined
                    : newButton
                }
              />
            </div>
          ) : (
            <div className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
              <div className="hidden md:block">
                <DataTable
                  data={rows}
                  columns={columns}
                  enableSorting={false}
                  className="rounded-none border-0"
                />
              </div>
              <ul className="divide-y divide-table-divider md:hidden">
                {rows.map(
                  (position) => {
                    const menu =
                      menuFor(position);

                    return (
                      <li
                        key={position.id}
                        className="flex items-start justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <p
                            className={`font-semibold ${
                              position.active
                                ? "text-fg"
                                : "text-fg-muted line-through"
                            }`}
                          >
                            {position.title}
                          </p>
                          {position.archivedAt && (
                            <p className="type-caption text-fg-muted">
                              {tCommon("archived.badge")}
                            </p>
                          )}
                          <p className="type-caption text-fg-secondary">
                            {position.reportsToId
                              ? t("positions.reportsToLine", {
                                  title:
                                    byId.get(
                                      position.reportsToId,
                                    )?.title ?? "—",
                                })
                              : t("positions.top")}
                            {position.departmentId
                              ? ` · ${departmentName(position.departmentId)}`
                              : ""}
                          </p>
                        </div>
                        {menu.length > 0 && (
                          <RowActionsMenu
                            dir={i18n.dir()}
                            label={t("positions.actions.for", {
                              title: position.title,
                            })}
                            items={menu}
                          />
                        )}
                      </li>
                    );
                  },
                )}
              </ul>
            </div>
          )}
        </>
      ) : (
        <>
          {branches.length > 1 && (
            <FormField
              id="chart-branch"
              label={t("positions.chart.branch")}
              className="w-full gap-1 sm:w-64"
            >
              <Select
                aria-label={t(
                  "positions.chart.branch",
                )}
                dir={i18n.dir()}
                value={
                  list.filters.branch ??
                  "all"
                }
                onValueChange={(next) =>
                  list.setFilter(
                    "branch",
                    next === "all"
                      ? null
                      : (next ?? null),
                  )
                }
                options={[
                  {
                    value: "all",
                    label: t(
                      "positions.chart.allBranches",
                    ),
                  },
                  ...branches.map(
                    (branch) => ({
                      value: branch.id,
                      label: branch.name,
                    }),
                  ),
                ]}
              />
            </FormField>
          )}

          {chart.isPending ? (
            <Skeleton className="h-64 rounded-card" />
          ) : chart.isError ? (
            <div className="rounded-card border border-border bg-surface py-10">
              <ErrorState
                title={tCommon("composite.errorTitle")}
                description={tCommon(
                  "composite.errorDescription",
                )}
                retryLabel={tCommon("composite.retry")}
                onRetry={() => {
                  void chart.refetch();
                }}
              />
            </div>
          ) : chartNodes.length === 0 ? (
            <div className="rounded-card border border-border bg-surface py-10">
              <EmptyState
                icon={
                  <Network
                    aria-hidden="true"
                    className="size-6"
                  />
                }
                title={t("positions.chart.empty")}
              />
            </div>
          ) : (
            <TreeList
              aria-label={t(
                "positions.views.chart",
              )}
              nodes={chartNodes}
              collapsible={{
                expandLabel: (node) =>
                  t("positions.chart.expand", {
                    title:
                      chart.data?.find(
                        (row) =>
                          row.id === node.id,
                      )?.title ?? "",
                  }),
                collapseLabel: (node) =>
                  t("positions.chart.collapse", {
                    title:
                      chart.data?.find(
                        (row) =>
                          row.id === node.id,
                      )?.title ?? "",
                  }),
              }}
            />
          )}
        </>
      )}

      {editing && (
        <PositionFormSheet
          position={editing.position}
          positions={positions}
          departments={departments}
          defaults={editing.defaults}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}

      {deleting && (
        <DeleteEntityDialog
          key={deleting.id}
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(null);
            }
          }}
          name={deleting.title}
          description={t("positions.remove.description")}
          request={() =>
            removePosition.mutateAsync(
              deleting.id,
            )
          }
          blockerAction={(blocker) =>
            blocker.key === "employees" ? (
              <Link
                to="/hr/employees"
                className="type-caption font-semibold text-brand-primary hover:underline"
              >
                {t("positions.remove.openEmployees")}
              </Link>
            ) : undefined
          }
        />
      )}

      {restoring && (
        <RestorePositionDialog
          key={restoring.id}
          position={restoring}
          titleOf={(positionId) =>
            byId.get(positionId)?.title
          }
          onOpenChange={(open) => {
            if (!open) {
              setRestoring(null);
            }
          }}
        />
      )}

      {statusOf && (
        <PositionStatusDialog
          position={statusOf}
          onOpenChange={(open) => {
            if (!open) {
              setStatusOf(null);
            }
          }}
        />
      )}
    </section>
  );
}
