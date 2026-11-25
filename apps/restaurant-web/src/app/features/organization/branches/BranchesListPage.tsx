import {
  useMemo,
  useState,
} from "react";

import {
  Building2,
  Info,
  MapPin,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RotateCcw,
  ShieldX,
  Trash2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  DeleteEntityDialog,
} from "@onsetway/app-kit";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  canAtBranch,
  canAtTenant,
  useAccessProfile,
} from "@onsetway/access-control";

import {
  countryName,
  i18n,
  timeZoneLabel,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  FormField,
  InfoBanner,
  PageHeader,
  RowActionsMenu,
  ArchivedToggle,
  ConfirmDialog,
  toast,
  Select,
  StatusBadge,
  type DataTableColumnDef,
  type RowActionItem,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useRestaurantProfile,
} from "../restaurant/restaurant.queries";

import {
  archivedFrom,
  filterBranchRows,
  orderBranchTree,
  parseContractType,
  type BranchRow,
} from "./branch-logic";

import {
  useBranchesOfType,
  useBranchList,
  useArchivedBranches,
  useDeleteBranch,
  useRestoreBranch,
} from "./branches.queries";

import {
  BRANCH_STATUSES,
  CONTRACT_TYPES,
  type Branch,
  type BranchStatus,
} from "./branches.types";

import {
  BranchFormSheet,
} from "./components/BranchFormSheet";

import {
  BranchStatusDialog,
} from "./components/BranchStatusDialog";

/*
 * Radix Select items can't use "".
 */
const ALL_TYPES = "__all__";

/*
 * ==========================================
 * BRANCHES — /organization/branches
 * ==========================================
 *
 * Two ways in, by where the user's access
 * is given (never by role name):
 *
 * - whole restaurant (tenant scope):
 *   GET /organization/branches (§7) — every
 *   branch, active and inactive; add,
 *   edit, deactivate / activate
 * - some branches only (branch manager):
 *   the admin list answers 403 (§7), so we
 *   show /accessible (§8) + each branch's
 *   record (§11); edit when allowed on that
 *   branch (§18). No add (tenant only) and no
 *   deactivate (it would lock them out of
 *   their own branch).
 *
 * Table with each branch indented under its
 * parent; search / status flatten it. Search
 * and status live in the URL. Cards on
 * phones. The technical code is never shown.
 */
export function BranchesListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    profile: access,
  } =
    useAccessProfile();

  const tenant =
    Boolean(
      access &&
        canAtTenant(
          access,
          "org.branch.view",
        ),
    );

  const canCreate =
    Boolean(
      access &&
        canAtTenant(
          access,
          "org.branch.create",
        ),
    );

  const canUpdateAll =
    Boolean(
      access &&
        canAtTenant(
          access,
          "org.branch.update",
        ),
    );

  const canEdit =
    (branch: Branch) =>
      canUpdateAll ||
      Boolean(
        access &&
          canAtBranch(
            access,
            branch.id,
            "org.branch.update",
          ),
      );

  const query =
    useBranchList(
      tenant
        ? "all"
        : "mine",
    );

  const restaurant =
    useRestaurantProfile(
      canCreate &&
        Boolean(
          access &&
            canAtTenant(
              access,
              "org.restaurant.view",
            ),
        ),
    );

  const list =
    useListUrlState([
      "status",
      "contract_type",
      "archived",
    ]);

  /*
   * "Show archived": deleted branches with
   * history (?status=archived), added dimmed
   * after the live ones. The filter and
   * restore were asked from the backend
   * (findings §8); until then the list
   * answers an error and a note says so.
   */
  const showArchived =
    tenant &&
    list.filters.archived === "1";

  const archivedQuery =
    useArchivedBranches(
      showArchived,
    );

  const statusFilter =
    tenant &&
    BRANCH_STATUSES.includes(
      list.filters.status as BranchStatus,
    )
      ? (list.filters.status as BranchStatus)
      : undefined;

  /*
   * O1 §2: contract type filter. With
   * whole-restaurant access the server
   * filters (?contract_type=); the full
   * list still feeds the form (names,
   * parents, head office).
   */
  const contractTypeFilter =
    parseContractType(
      list.filters.contract_type,
    );

  const ofType =
    useBranchesOfType(
      tenant
        ? contractTypeFilter
        : undefined,
    );

  const [
    sheet,
    setSheet,
  ] =
    useState<{
      open: boolean;
      branch: Branch | null;
    }>({
      open: false,
      branch: null,
    });

  /*
   * Row ⋯ → "Deactivate / Activate" dialog.
   */
  const [
    statusTarget,
    setStatusTarget,
  ] =
    useState<Branch | null>(null);

  /*
   * After-test §A: delete (or archive when
   * it has history).
   */
  const [
    deleting,
    setDeleting,
  ] =
    useState<Branch | null>(null);

  const removeBranch =
    useDeleteBranch();

  const [
    restoring,
    setRestoring,
  ] =
    useState<Branch | null>(null);

  const restoreBranch =
    useRestoreBranch();

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const branches =
    useMemo(
      () => query.data ?? [],
      [query.data],
    );

  const rows =
    useMemo(
      () =>
        filterBranchRows(
          orderBranchTree(
            tenant &&
              contractTypeFilter &&
              ofType.data
              ? ofType.data
              : branches,
            locale,
          ),
          {
            search:
              list.search,
            status:
              statusFilter,
            contractType:
              contractTypeFilter,
          },
        ),
      [branches, ofType.data, tenant, contractTypeFilter, locale, list.search, statusFilter],
    );

  const archived =
    useMemo(
      () => archivedFrom(archivedQuery.data, branches),
      [archivedQuery.data, branches],
    );

  const archivedRows =
    useMemo<BranchRow[]>(
      () =>
        showArchived
          ? filterBranchRows(
              archived.branches.map((branch) => ({
                branch,
                depth: 0,
                parentName: null,
                childCount: 0,
              })),
              {
                search: list.search,
                contractType: contractTypeFilter,
              },
            )
          : [],
      [showArchived, archived.branches, list.search, contractTypeFilter],
    );

  const allRows =
    useMemo(
      () => [...rows, ...archivedRows],
      [rows, archivedRows],
    );

  const listQuery =
    tenant &&
    contractTypeFilter
      ? ofType
      : query;

  /*
   * New branches start with the restaurant's
   * country / currency / time zone (or the
   * head office's, if the profile can't be
   * read).
   */
  const defaults =
    useMemo(
      () => {
        if (restaurant.data) {
          return {
            countryCode:
              restaurant.data.countryCode,
            currencyCode:
              restaurant.data.currencyCode,
            timezone:
              restaurant.data.timezone,
          };
        }

        const reference =
          branches.find(
            (branch) =>
              branch.isHeadOffice,
          ) ?? branches[0];

        return reference
          ? {
              countryCode:
                reference.countryCode,
              currencyCode:
                reference.currencyCode,
              timezone:
                reference.timezoneCode,
            }
          : {};
      },
      [restaurant.data, branches],
    );

  const openCreate = () =>
    setSheet({
      open: true,
      branch: null,
    });

  const openEdit = (
    branch: Branch,
  ) =>
    setSheet({
      open: true,
      branch,
    });

  /*
   * ⋯ menu: Edit (when allowed on that
   * branch) + Deactivate / Activate (whole-
   * restaurant access only).
   */
  const actions =
    (branch: Branch) => {
      const items: RowActionItem[] = [];

      /*
       * An archived branch: restore only.
       */
      if (branch.archivedAt) {
        if (canUpdateAll) {
          items.push({
            id: "restore",
            label: t("branches.restore.button"),
            icon: <RotateCcw />,
            onSelect: () =>
              setRestoring(branch),
          });
        }

        return items.length > 0 ? (
          <RowActionsMenu
            dir={i18n.dir()}
            label={t("branches.actionsLabel", { name: branch.name })}
            items={items}
          />
        ) : null;
      }

      if (canEdit(branch)) {
        items.push({
          id: "edit",
          label: t("branches.edit"),
          icon: <Pencil />,
          onSelect: () =>
            openEdit(branch),
        });
      }

      if (
        tenant &&
        canUpdateAll
      ) {
        const deactivate =
          branch.status ===
          "active";

        items.push({
          id: "status",
          label: t(
            `branches.status.${
              deactivate
                ? "deactivate"
                : "activate"
            }.button`,
          ),
          icon: deactivate ? (
            <PowerOff />
          ) : (
            <Power />
          ),
          destructive:
            deactivate,
          separatorBefore:
            items.length > 0,
          onSelect: () =>
            setStatusTarget(
              branch,
            ),
        });

        /*
         * The head office can't be deleted.
         */
        if (!branch.isHeadOffice) {
          items.push({
            id: "delete",
            label: t("branches.remove.button"),
            icon: <Trash2 />,
            destructive: true,
            onSelect: () =>
              setDeleting(branch),
          });
        }
      }

      return (
        <RowActionsMenu
          dir={i18n.dir()}
          label={t(
            "branches.actionsLabel",
            {
              name: branch.name,
            },
          )}
          items={items}
        />
      );
    };

  const columns =
    useMemo<DataTableColumnDef<BranchRow>[]>(
      () => [
        {
          id: "name",
          header: t(
            "branches.columns.name",
          ),
          cell: ({ row }) => (
            <BranchNameCell
              row={row.original}
            />
          ),
        },
        {
          id: "contractType",
          header: t(
            "branches.columns.contractType",
          ),
          cell: ({ row }) =>
            row.original.branch
              .contractType ? (
              <span className="type-body-sm text-fg-secondary">
                {t(
                  `contractTypes.${row.original.branch.contractType}.label`,
                )}
              </span>
            ) : (
              "—"
            ),
        },
        {
          id: "locale",
          header: t(
            "branches.columns.locale",
          ),
          cell: ({ row }) => (
            <LocaleCell
              branch={
                row.original.branch
              }
              locale={locale}
            />
          ),
        },
        {
          id: "status",
          header: t(
            "branches.columns.status",
          ),
          cell: ({ row }) => (
            <BranchStatusBadge
              status={
                row.original.branch
                  .status
              }
              archived={Boolean(row.original.branch.archivedAt)}
            />
          ),
        },
        {
          id: "actions",
          header: () => (
            <span className="sr-only">
              {t(
                "branches.columns.actions",
              )}
            </span>
          ),
          cell: ({ row }) => (
            <div className="flex justify-end">
              {actions(
                row.original.branch,
              )}
            </div>
          ),
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale, tenant, canUpdateAll, access],
    );

  const createButton =
    canCreate ? (
      <Button
        onClick={openCreate}
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("branches.add")}
      </Button>
    ) : undefined;

  /*
   * 403 from the admin list: say it plainly
   * (shouldn't happen — we only call it with
   * tenant access — but access can change
   * while the page is open).
   */
  if (
    query.isError &&
    toApiError(query.error)
      .status === 403
  ) {
    return (
      <section className="space-y-5">
        <PageHeader
          title={t("branches.title")}
        />
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <ShieldX
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t(
              "branches.forbidden.title",
            )}
            description={t(
              "branches.forbidden.description",
            )}
          />
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {!tenant && (
          <InfoBanner
            tone="info"
            icon={<Info />}
            title={t(
              "branches.mine.title",
            )}
            description={t(
              "branches.mine.description",
            )}
          />
        )}

        <ListPageTemplate
          title={t("branches.title")}
          description={t(
            "branches.description",
          )}
          total={
            listQuery.data
              ? allRows.length
              : undefined
          }
          primaryAction={
            createButton
          }
          search={{
            value:
              list.search,
            onChange:
              list.setSearch,
            placeholder: t(
              "branches.search",
            ),
          }}
          filters={
            <div className="flex flex-wrap items-end gap-3">
              <FormField
                id="branches-filter-contract-type"
                label={t(
                  "branches.contractTypeFilter",
                )}
                className="w-full gap-1 sm:w-60"
              >
                <Select
                  aria-label={t(
                    "branches.contractTypeFilter",
                  )}
                  dir={i18n.dir()}
                  value={
                    contractTypeFilter ??
                    ALL_TYPES
                  }
                  onValueChange={(value) =>
                    list.setFilter(
                      "contract_type",
                      value === ALL_TYPES
                        ? null
                        : value,
                    )
                  }
                  options={[
                    {
                      value: ALL_TYPES,
                      label: t(
                        "branches.allContractTypes",
                      ),
                    },
                    ...CONTRACT_TYPES.map(
                      (type) => ({
                        value: type,
                        label: t(
                          `contractTypes.${type}.label`,
                        ),
                      }),
                    ),
                  ]}
                />
              </FormField>

              {tenant && (
                /*
                 * After-test §A: a stopped branch
                 * is archived and hidden from the
                 * list. Showing them needs a list
                 * option the server doesn't have yet.
                 */
                <ArchivedToggle
                  checked={showArchived}
                  onCheckedChange={(checked) =>
                    list.setFilter(
                      "archived",
                      checked ? "1" : null,
                    )
                  }
                  label={tCommon("archived.show")}
                  hint={
                    showArchived && archivedQuery.data && !archived.ignored
                      ? `(${archived.branches.length})`
                      : undefined
                  }
                />
              )}
            </div>
          }
          status={
            listQuery.isPending
              ? "loading"
              : listQuery.isError
                ? "error"
                : "ready"
          }
          error={listQuery.error}
          onRetry={() => {
            void listQuery.refetch();
          }}
          isFiltered={
            Boolean(
              list.search,
            ) ||
            Boolean(
              statusFilter,
            ) ||
            Boolean(
              contractTypeFilter,
            )
          }
          onClearFilters={
            list.clearAll
          }
          isEmpty={
            allRows.length === 0
          }
          empty={{
            icon: (
              <MapPin
                aria-hidden="true"
                className="size-6"
              />
            ),
            title: t(
              tenant
                ? "branches.empty.title"
                : "branches.mine.emptyTitle",
            ),
            description: t(
              tenant
                ? "branches.empty.description"
                : "branches.mine.emptyDescription",
            ),
            action:
              createButton,
          }}
        >
          <div
            aria-busy={
              listQuery.isFetching ||
              archivedQuery.isFetching
            }
          >
            {showArchived && (archivedQuery.isError || archived.ignored) && (
              <div className="p-4">
                <InfoBanner
                  tone="warning"
                  icon={<Info />}
                  title={t("branches.archived.unavailableTitle")}
                  description={t("branches.archived.unavailableHint")}
                />
              </div>
            )}
            {/* Desktop: table */}
            <div className="hidden md:block">
              <DataTable
                data={allRows}
                columns={columns}
                enableSorting={false}
                className="rounded-none border-0"
              />
            </div>

            {/* Phones: cards */}
            <ul className="divide-y divide-table-divider md:hidden">
              {allRows.map(
                (row) => (
                  <li
                    key={
                      row.branch.id
                    }
                    className="space-y-2 px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <BranchNameCell
                        row={row}
                      />
                      <BranchStatusBadge
                        status={
                          row.branch
                            .status
                        }
                        archived={Boolean(row.branch.archivedAt)}
                      />
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-2"
                      style={{
                        /*
                         * Line up under the name
                         * (indent + icon).
                         */
                        paddingInlineStart: `${row.depth * 1.75 + 2.75}rem`,
                      }}
                    >
                      <LocaleCell
                        branch={
                          row.branch
                        }
                        locale={
                          locale
                        }
                      />
                      {actions(
                        row.branch,
                      )}
                    </div>
                  </li>
                ),
              )}
            </ul>
          </div>
        </ListPageTemplate>
      </div>

      <BranchFormSheet
        open={sheet.open}
        onOpenChange={(open) =>
          setSheet(
            (current) => ({
              ...current,
              open,
            }),
          )
        }
        branch={sheet.branch}
        branches={branches}
        defaults={defaults}
      />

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
          description={t("branches.remove.description")}
          request={() =>
            removeBranch.mutateAsync(
              deleting.id,
            )
          }
          blockerAction={(blocker) =>
            blocker.key === "warehouses" ? (
              <Link
                to="/inventory/warehouses"
                className="type-caption font-semibold text-brand-primary hover:underline"
              >
                {t("branches.remove.openWarehouses")}
              </Link>
            ) : blocker.key === "employees" ? (
              <Link
                to="/hr/employees"
                className="type-caption font-semibold text-brand-primary hover:underline"
              >
                {t("branches.remove.openEmployees")}
              </Link>
            ) : undefined
          }
        />
      )}

      {restoring && (
        <ConfirmDialog
          key={restoring.id}
          open
          onOpenChange={(open) => {
            if (!open) {
              setRestoring(null);
            }
          }}
          title={t("branches.restore.title", { name: restoring.name })}
          description={t("branches.restore.description")}
          cancelLabel={t("branches.restore.cancel")}
          confirmLabel={t("branches.restore.confirm")}
          confirmVariant="primary"
          onConfirm={async () => {
            await restoreBranch.mutateAsync(restoring.id);
            toast.success(t("branches.restore.success", { name: restoring.name }));
          }}
          onConfirmError={(error) => {
            const code = toApiError(error).code;
            const generic = i18n.t("errors:server.GENERIC");

            toast.error(
              code
                ? i18n.t(`errors:server.${code}`, { defaultValue: generic })
                : generic,
            );
          }}
        />
      )}

      {statusTarget && (
        <BranchStatusDialog
          key={statusTarget.id}
          branch={statusTarget}
          open
          onOpenChange={(open) => {
            if (!open) {
              setStatusTarget(null);
            }
          }}
        />
      )}
    </>
  );
}

/*
 * Name, indented under its parent with a
 * soft └ connector, a location mark, "Head
 * office" and, in a filtered (flat) list,
 * "under X". Inactive branches are dimmed.
 */
function BranchNameCell({
  row,
}: {
  row: BranchRow;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const {
    branch,
    depth,
    parentName,
  } = row;

  const inactive =
    branch.status ===
    "inactive";

  return (
    <div
      className="flex min-w-0 items-center gap-2.5"
      style={{
        paddingInlineStart: `${Math.max(0, depth - 1) * 1.75}rem`,
      }}
    >
      {depth > 0 && (
        <span
          aria-hidden="true"
          className="
            -mt-4
            h-5
            w-3.5
            shrink-0
            rounded-es-md
            border-b-2
            border-s-2
            border-border-strong/70
          "
        />
      )}

      <span
        aria-hidden="true"
        className={`
          inline-flex
          size-9
          shrink-0
          items-center
          justify-center
          rounded-full
          ring-1
          ring-inset
          ${
            branch.isHeadOffice
              ? "bg-brand-primary/15 text-brand-primary ring-brand-primary/30"
              : "bg-brand-soft text-brand-secondary ring-brand-primary/15 dark:text-brand-primary"
          }
          ${inactive ? "opacity-50 grayscale" : ""}
        `}
      >
        {branch.isHeadOffice ? (
          <Building2 className="size-4" />
        ) : (
          <MapPin className="size-4" />
        )}
      </span>

      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <span
            className={`
              truncate
              font-semibold
              ${
                inactive
                  ? "text-fg-muted"
                  : "text-fg"
              }
            `}
          >
            {branch.name}
          </span>

          {branch.isHeadOffice && (
            <Badge variant="primary">
              {t(
                "fields.headOffice",
              )}
            </Badge>
          )}
        </p>

        {depth === 0 &&
          parentName && (
            <p className="type-caption text-fg-muted">
              {t(
                "branches.underParent",
                {
                  name: parentName,
                },
              )}
            </p>
          )}

        {row.childCount > 0 && (
          <p className="type-caption text-fg-muted">
            {t(
              "branches.childCount",
              {
                count:
                  row.childCount,
              },
            )}
          </p>
        )}
      </div>
    </div>
  );
}

function LocaleCell({
  branch,
  locale,
}: {
  branch: Branch;
  locale: string;
}) {
  return (
    <div className="min-w-0 type-body-sm">
      <p className="text-fg">
        {countryName(
          branch.countryCode,
          locale,
        )}
        <span className="text-fg-muted">
          {" · "}
          {branch.currencyCode}
        </span>
      </p>
      <p
        dir="ltr"
        className="truncate type-caption text-fg-muted rtl:text-end"
      >
        {timeZoneLabel(
          branch.timezoneCode,
        )}
      </p>
    </div>
  );
}

function BranchStatusBadge({
  status,
  archived = false,
}: {
  status: BranchStatus;
  archived?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/organization",
    );

  if (archived) {
    return (
      <StatusBadge status="inactive">
        {i18n.t("common:archived.badge")}
      </StatusBadge>
    );
  }

  return (
    <StatusBadge
      status={
        status === "active"
          ? "active"
          : "inactive"
      }
    >
      {t(
        `branches.statuses.${status}`,
      )}
    </StatusBadge>
  );
}

