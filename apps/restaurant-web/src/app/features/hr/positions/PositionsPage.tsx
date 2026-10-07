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
  UserRound,
} from "lucide-react";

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
  Switch,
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
  sortPositions,
  type PositionFormValues,
} from "./position-logic";

import {
  useAllPositions,
  useOrgChart,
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

  const [
    showStopped,
    setShowStopped,
  ] =
    useState(false);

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

  const byId =
    useMemo(
      () =>
        new Map(
          positions.map(
            (position) => [
              position.id,
              position,
            ],
          ),
        ),
      [positions],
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

        return sortPositions(
          positions.filter(
            (position) =>
              (showStopped ||
                position.active) &&
              (!needle ||
                position.title
                  .toLocaleLowerCase()
                  .includes(needle)),
          ),
          locale,
        );
      },
      [positions, search, showStopped, locale],
    );

  const menuFor =
    (position: Position): RowActionItem[] => {
      if (!canUpdate && !canCreate) {
        return [];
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
          {t(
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
            <label className="flex items-center gap-3">
              <span className="type-body-sm text-fg">
                {t("positions.showStopped")}
              </span>
              <Switch
                checked={showStopped}
                onCheckedChange={
                  setShowStopped
                }
              />
            </label>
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
