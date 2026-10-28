import {
  useMemo,
  useState,
} from "react";

import {
  Building2,
  FolderPlus,
  FolderTree,
  Pencil,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";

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
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  RowActionsMenu,
  SearchBar,
  Select,
  Skeleton,
  TreeList,
  type RowActionItem,
  type TreeListNode,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  HR,
} from "../hr-permissions";

import {
  DepartmentFormSheet,
} from "./components/DepartmentFormSheet";

import {
  sortDepartments,
  type DepartmentFormValues,
} from "./department-logic";

import {
  useDepartments,
  useDeleteDepartment,
} from "./departments.queries";

import type {
  Department,
} from "./departments.types";

/*
 * ==========================================
 * DEPARTMENTS — /hr/departments
 * ==========================================
 *
 * GET /org/departments (org.department.view,
 * HR & Attendance v1.0 §2) as a tree.
 *
 * - Branch filter: a branch shows its own
 *   departments + whole-restaurant ones
 * - Search by name (keeps the parents so the
 *   tree still reads)
 * - Each row: name, "Whole restaurant" or the
 *   branch, the manager; ⋯ Add a
 *   sub-department · Edit
 *   (org.department.manage)
 * - No delete in the contract
 */
export function DepartmentsPage() {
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

  const canManage =
    useCan(HR.departmentManage);

  const [
    branchId,
    setBranchId,
  ] =
    useState<string | null>(null);

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    editing,
    setEditing,
  ] =
    useState<{
      department: Department | null;
      defaults?: Partial<DepartmentFormValues>;
    } | null>(null);

  /*
   * After-test §A: refused while it has
   * sub-departments or job titles.
   */
  const [
    deleting,
    setDeleting,
  ] =
    useState<Department | null>(null);

  const removeDepartment =
    useDeleteDepartment();

  /*
   * Every department (for parents in the
   * form); the filter narrows the tree.
   */
  const allQuery =
    useDepartments();

  const query =
    useDepartments(
      branchId,
      Boolean(branchId),
    );

  const all =
    useMemo(
      () => allQuery.data ?? [],
      [allQuery.data],
    );

  const shown =
    useMemo(
      () => {
        const base =
          branchId
            ? (query.data ?? [])
            : all;

        const needle =
          search
            .trim()
            .toLocaleLowerCase();

        if (!needle) {
          return sortDepartments(
            base,
            locale,
          );
        }

        const byId =
          new Map(
            base.map(
              (department) => [
                department.id,
                department,
              ],
            ),
          );

        const keep =
          new Set<string>();

        for (const department of base) {
          if (
            department.name
              .toLocaleLowerCase()
              .includes(needle)
          ) {
            let current: Department | undefined =
              department;

            while (current && !keep.has(current.id)) {
              keep.add(current.id);
              current = current.parentId
                ? byId.get(current.parentId)
                : undefined;
            }
          }
        }

        return sortDepartments(
          base.filter(
            (department) =>
              keep.has(department.id),
          ),
          locale,
        );
      },
      [branchId, query.data, all, search, locale],
    );

  const branchName =
    (department: Department) =>
      department.branchId
        ? (department.branchName ??
          branches.find(
            (branch) =>
              branch.id ===
              department.branchId,
          )?.name ??
          t("employees.unknownBranch"))
        : t("departments.wholeRestaurant");

  const menuFor =
    (department: Department): RowActionItem[] =>
      canManage
        ? [
            {
              id: "child",
              label: t("departments.actions.addChild"),
              icon: <FolderPlus />,
              onSelect: () =>
                setEditing({
                  department: null,
                  defaults: {
                    parentId:
                      department.id,
                    branchId:
                      department.branchId ??
                      "",
                  },
                }),
            },
            {
              id: "edit",
              label: t("departments.actions.edit"),
              icon: <Pencil />,
              onSelect: () =>
                setEditing({
                  department,
                }),
            },
            {
              id: "delete",
              label: t("departments.remove.button"),
              icon: <Trash2 />,
              destructive: true,
              separatorBefore: true,
              onSelect: () =>
                setDeleting(department),
            },
          ]
        : [];

  const nodes: TreeListNode[] =
    shown.map(
      (department) => {
        const menu =
          menuFor(department);

        return {
          id: department.id,
          parentId:
            department.parentId,
          content: (
            <div className="min-w-0 space-y-0.5">
              <p className="truncate type-body-sm font-semibold text-fg">
                {department.name}
              </p>
              {department.managerName && (
                <p className="flex items-center gap-1 type-caption text-fg-secondary">
                  <UserRound
                    aria-hidden="true"
                    className="size-3.5"
                  />
                  {department.managerName}
                </p>
              )}
            </div>
          ),
          aside: (
            <>
              <Badge
                variant={
                  department.branchId
                    ? "neutral"
                    : undefined
                }
              >
                <Building2
                  aria-hidden="true"
                  className="size-3"
                />
                {branchName(department)}
              </Badge>
              {menu.length > 0 && (
                <RowActionsMenu
                  dir={i18n.dir()}
                  label={t(
                    "departments.actions.for",
                    {
                      name: department.name,
                    },
                  )}
                  items={menu}
                />
              )}
            </>
          ),
        };
      },
    );

  const loading =
    allQuery.isPending ||
    (Boolean(branchId) &&
      query.isPending);

  const failed =
    allQuery.isError ||
    (Boolean(branchId) &&
      query.isError);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("departments.title")}
        description={t(
          "departments.description",
        )}
        actions={
          canManage ? (
            <Button
              onClick={() =>
                setEditing({
                  department: null,
                  defaults: {
                    branchId:
                      branchId ?? "",
                  },
                })
              }
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("departments.new")}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <SearchBar
            value={search}
            onValueChange={setSearch}
            onSubmit={() => undefined}
            placeholder={t(
              "departments.search",
            )}
            searchLabel={tCommon(
              "composite.searchLabel",
            )}
            clearLabel={tCommon(
              "composite.clearSearch",
            )}
          />
        </div>
        {branches.length > 1 && (
          <FormField
            id="departments-branch"
            label={t("departments.fields.branch")}
            className="w-full gap-1 sm:w-64"
          >
            <Select
              aria-label={t(
                "departments.fields.branch",
              )}
              dir={i18n.dir()}
              value={
                branchId ??
                "all"
              }
              onValueChange={(next) =>
                setBranchId(
                  next === "all"
                    ? null
                    : (next ?? null),
                )
              }
              options={[
                {
                  value: "all",
                  label: t(
                    "departments.allBranches",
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
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-card" />
      ) : failed ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon(
              "composite.errorDescription",
            )}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void allQuery.refetch();
              void query.refetch();
            }}
          />
        </div>
      ) : nodes.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <FolderTree
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t(
              search
                ? "departments.noMatches"
                : "departments.empty.title",
            )}
            description={
              search
                ? undefined
                : t("departments.empty.description")
            }
          />
        </div>
      ) : (
        <TreeList
          key={
            search
              ? "search"
              : "tree"
          }
          aria-label={t(
            "departments.title",
          )}
          nodes={nodes}
          collapsible={{
            expandLabel: (node) =>
              t("departments.expand", {
                name:
                  shown.find(
                    (entry) =>
                      entry.id ===
                      node.id,
                  )?.name ?? "",
              }),
            collapseLabel: (node) =>
              t("departments.collapse", {
                name:
                  shown.find(
                    (entry) =>
                      entry.id ===
                      node.id,
                  )?.name ?? "",
              }),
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
          name={deleting.name}
          description={t("departments.remove.description")}
          request={() =>
            removeDepartment.mutateAsync(
              deleting.id,
            )
          }
        />
      )}

      {editing && (
        <DepartmentFormSheet
          department={
            editing.department
          }
          departments={all}
          defaults={
            editing.defaults
          }
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}
    </section>
  );
}
