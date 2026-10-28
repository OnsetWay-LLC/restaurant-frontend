import {
  useMemo,
  useState,
} from "react";

import {
  Plus,
  Users,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  Can,
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Avatar,
  Button,
  ChoiceChip,
  DataTable,
  FormField,
  Select,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  HR,
} from "../hr-permissions";

import {
  sortPositions,
} from "../positions/position-logic";

import {
  useAllPositions,
} from "../positions/positions.queries";

import {
  EmployeeFormSheet,
} from "./components/EmployeeFormSheet";

import {
  EmployeeStatusBadge,
} from "./components/EmployeeStatusBadge";

import {
  useEmployeeCount,
  useEmployees,
} from "./employees.queries";

import {
  EMPLOYMENT_STATUSES,
  type EmployeeRow,
  type EmploymentStatus,
} from "./employees.types";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * EMPLOYEES — /hr/employees
 * ==========================================
 *
 * GET /hr/employees (hr.employee.view, §4):
 * search by name, employee code or national
 * ID; status chips (with counts); the
 * header's branch narrows it (branch users
 * only see their branches anyway).
 *
 * Name → the profile. "New employee"
 * (hr.employee.create) opens the form, then
 * the new profile.
 *
 * Position filter (?position=, with
 * hr.position.view — HR & Attendance v1.0
 * §4: position_id).
 */
export function EmployeesListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const {
    i18n,
  } =
    useTranslation();

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const navigate =
    useNavigate();

  const list =
    useListUrlState([
      "status",
      "position",
    ]);

  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  const branchId =
    selectedBranchId &&
    selectedBranchId !== ALL_BRANCHES
      ? selectedBranchId
      : undefined;

  const status =
    EMPLOYMENT_STATUSES.includes(
      list.filters.status as EmploymentStatus,
    )
      ? (list.filters.status as EmploymentStatus)
      : undefined;

  const query =
    useEmployees({
      page: list.page,
      limit: PAGE_SIZE,
      search: list.search,
      branchId,
      status,
      positionId:
        list.filters.position ??
        undefined,
    });

  const canViewPositions =
    useCan(HR.positionView);

  const positionsQuery =
    useAllPositions(
      canViewPositions,
    );

  const allCount =
    useEmployeeCount({
      search: list.search,
      branchId,
    });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const rows =
    useMemo(
      () =>
        query.data?.items ?? [],
      [query.data],
    );

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(
      1,
      Math.ceil(
        total /
          PAGE_SIZE,
      ),
    );

  const branchName =
    (id: string) =>
      branches.find(
        (branch) =>
          branch.id === id,
      )?.name ??
      t("employees.unknownBranch");

  const columns =
    useMemo<DataTableColumnDef<EmployeeRow>[]>(
      () => [
        {
          id: "name",
          header: t("employees.columns.name"),
          cell: ({ row }) => (
            <NameCell row={row.original} />
          ),
        },
        {
          id: "position",
          header: t("employees.columns.position"),
          cell: ({ row }) =>
            row.original.positionTitle ? (
              <span className="type-body-sm text-fg">
                {row.original.positionTitle}
              </span>
            ) : (
              <span className="type-body-sm text-fg-muted">
                —
              </span>
            ),
        },
        {
          id: "branch",
          header: t("employees.columns.branch"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg">
              {branchName(
                row.original.branchId,
              )}
            </span>
          ),
        },
        {
          id: "hired",
          header: t("employees.columns.hireDate"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg-secondary">
              {formatDay(
                row.original.hireDate,
                locale,
              )}
            </span>
          ),
        },
        {
          id: "status",
          header: t("employees.columns.status"),
          cell: ({ row }) => (
            <EmployeeStatusBadge
              status={row.original.status}
            />
          ),
        },
      ],
      // branchName reads branches
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale, branches],
    );

  const addButton = (
    <Can permission={HR.employeeCreate}>
      <Button
        onClick={() =>
          setCreating(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("employees.add")}
      </Button>
    </Can>
  );

  return (
    <>
      <ListPageTemplate
        title={t("employees.title")}
        description={t(
          "employees.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        primaryAction={addButton}
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: t(
            "employees.search",
          ),
        }}
        filters={
          <div
            role="group"
            aria-label={t(
              "employees.filters.status",
            )}
            className="flex flex-wrap gap-2"
          >
            <ChoiceChip
              selected={!status}
              count={allCount.data}
              onClick={() =>
                list.setFilter(
                  "status",
                  null,
                )
              }
            >
              {t("employees.filters.all")}
            </ChoiceChip>
            {EMPLOYMENT_STATUSES.map(
              (value) => (
                <ChoiceChip
                  key={value}
                  selected={
                    status === value
                  }
                  onClick={() =>
                    list.setFilter(
                      "status",
                      status === value
                        ? null
                        : value,
                    )
                  }
                >
                  {t(
                    `employees.status.${value}`,
                  )}
                </ChoiceChip>
              ),
            )}
          </div>
        }
        status={
          query.isPending
            ? "loading"
            : query.isError
              ? "error"
              : "ready"
        }
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        summary={
          canViewPositions &&
          (positionsQuery.data ?? []).length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <FormField
                id="employees-position"
                label={t("employees.fields.position")}
                className="gap-1"
              >
                <Select
                  aria-label={t(
                    "employees.fields.position",
                  )}
                  dir={i18n.dir()}
                  value={
                    list.filters.position ??
                    "all"
                  }
                  onValueChange={(value) =>
                    list.setFilter(
                      "position",
                      value === "all"
                        ? null
                        : value,
                    )
                  }
                  options={[
                    {
                      value: "all",
                      label: t(
                        "employees.filters.allPositions",
                      ),
                    },
                    ...sortPositions(
                      positionsQuery.data ?? [],
                      locale,
                    ).map(
                      (position) => ({
                        value: position.id,
                        label: position.title,
                      }),
                    ),
                  ]}
                />
              </FormField>
            </div>
          ) : undefined
        }
        isFiltered={
          Boolean(list.search) ||
          Boolean(status) ||
          Boolean(list.filters.position)
        }
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Users
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("employees.empty.title"),
          description: t(
            "employees.empty.description",
          ),
          action: addButton,
        }}
        pagination={{
          page: Math.min(
            list.page,
            pageCount,
          ),
          pageCount,
          onPageChange:
            list.setPage,
        }}
      >
        <div
          className={`
            transition-opacity
            ${
              query.isPlaceholderData
                ? "opacity-60"
                : ""
            }
          `}
          aria-busy={
            query.isFetching
          }
        >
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
              (row) => (
                <li
                  key={row.id}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 space-y-1">
                    <NameCell row={row} />
                    <p className="truncate type-caption text-fg-muted">
                      {[
                        row.positionTitle,
                        branchName(
                          row.branchId,
                        ),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <EmployeeStatusBadge
                    status={row.status}
                  />
                </li>
              ),
            )}
          </ul>
        </div>
      </ListPageTemplate>

      {creating && (
        <EmployeeFormSheet
          onOpenChange={setCreating}
          onSaved={(employee) =>
            navigate(
              `/hr/employees/${employee.id}`,
            )
          }
        />
      )}
    </>
  );
}

function NameCell({
  row,
}: {
  row: EmployeeRow;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar
        name={row.fullName}
        size="sm"
      />
      <div className="min-w-0">
        <Link
          to={`/hr/employees/${row.id}`}
          className="
            block
            max-w-full
            truncate
            rounded-sm
            font-semibold
            text-fg
            transition-colors
            hover:text-brand-primary
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
          "
        >
          {row.fullName}
        </Link>
        <p
          dir="ltr"
          className="truncate font-mono type-caption text-fg-muted rtl:text-end"
        >
          {row.code}
        </p>
      </div>
    </div>
  );
}
