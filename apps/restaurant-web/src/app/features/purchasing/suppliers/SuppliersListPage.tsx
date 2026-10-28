import {
  useMemo,
  useState,
} from "react";

import {
  Phone,
  Plus,
  Truck,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Avatar,
  Button,
  ChoiceChip,
  DataTable,
  RowActionsMenu,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  PUR,
} from "../purchasing-permissions";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  SupplierFormSheet,
} from "./components/SupplierFormSheet";

import {
  SupplierStatusBadge,
} from "./components/SupplierStatusBadge";

import {
  useSupplierCount,
  useSuppliers,
} from "./suppliers.queries";

import {
  SUPPLIER_STATUSES,
  type Supplier,
  type SupplierStatus,
} from "./suppliers.types";

import {
  useSupplierActions,
} from "./use-supplier-actions";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * SUPPLIERS — /purchasing/suppliers
 * ==========================================
 *
 * GET /purchasing/suppliers (pur.supplier.view,
 * v1.2 §1.3): search by number, name, phone or
 * tax number; status chips (all / active /
 * stopped / blacklisted) with counts.
 *
 * Columns: supplier (name + SUP number),
 * contact, payment terms, payables account,
 * status, ⋯ (open, edit, stop / reactivate /
 * blacklist — head office only).
 * "New supplier" (pur.supplier.create, head
 * office) → the form, then the new supplier.
 */
export function SuppliersListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const navigate =
    useNavigate();

  const list =
    useListUrlState([
      "status",
    ]);

  const status =
    SUPPLIER_STATUSES.includes(
      list.filters.status as SupplierStatus,
    )
      ? (list.filters.status as SupplierStatus)
      : undefined;

  const query =
    useSuppliers({
      page: list.page,
      limit: PAGE_SIZE,
      search: list.search,
      status,
    });

  const allCount =
    useSupplierCount({
      search: list.search,
    });

  const canCreate =
    useHeadOfficeCan(
      PUR.supplierCreate,
    );

  const actions =
    useSupplierActions();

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

  const columns =
    useMemo<DataTableColumnDef<Supplier>[]>(
      () => [
        {
          id: "name",
          header: t("suppliers.columns.name"),
          cell: ({ row }) => (
            <NameCell supplier={row.original} />
          ),
        },
        {
          id: "contact",
          header: t("suppliers.columns.contact"),
          cell: ({ row }) =>
            row.original.phone ||
            row.original.email ? (
              <div className="min-w-0 space-y-0.5">
                {row.original.phone && (
                  <p
                    dir="ltr"
                    className="truncate text-start type-body-sm text-fg"
                  >
                    {row.original.phone}
                  </p>
                )}
                {row.original.email && (
                  <p
                    dir="ltr"
                    className="truncate text-start type-caption text-fg-secondary"
                  >
                    {row.original.email}
                  </p>
                )}
              </div>
            ) : (
              <span className="text-fg-muted">
                —
              </span>
            ),
        },
        {
          id: "terms",
          header: t("suppliers.columns.terms"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg">
              {t("suppliers.terms", {
                count:
                  row.original.paymentTermsDays,
              })}
            </span>
          ),
        },
        {
          id: "account",
          header: t("suppliers.columns.account"),
          cell: ({ row }) => (
            <AccountCell supplier={row.original} />
          ),
        },
        {
          id: "status",
          header: t("suppliers.columns.status"),
          cell: ({ row }) => (
            <SupplierStatusBadge
              status={row.original.status}
            />
          ),
        },
        {
          id: "actions",
          header: () => (
            <span className="sr-only">
              {t("common.actions")}
            </span>
          ),
          cell: ({ row }) => (
            <div className="flex justify-end">
              <RowActionsMenu
                dir={i18n.dir()}
                label={t(
                  "common.actionsFor",
                  {
                    name: row.original.name,
                  },
                )}
                items={actions.itemsFor(
                  row.original,
                )}
              />
            </div>
          ),
        },
      ],
      // itemsFor only changes with permissions
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, actions.canUpdate],
    );

  const addButton =
    canCreate ? (
      <Button
        onClick={() =>
          setCreating(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("suppliers.add")}
      </Button>
    ) : null;

  return (
    <>
      <ListPageTemplate
        title={t("suppliers.title")}
        description={t(
          "suppliers.description",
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
            "suppliers.search",
          ),
        }}
        filters={
          <div
            role="group"
            aria-label={t(
              "suppliers.filters.status",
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
              {t("suppliers.filters.all")}
            </ChoiceChip>
            {SUPPLIER_STATUSES.map(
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
                    `suppliers.status.${value}`,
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
        isFiltered={
          Boolean(list.search) ||
          Boolean(status)
        }
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Truck
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("suppliers.empty.title"),
          description: t(
            "suppliers.empty.description",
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
              (supplier) => (
                <li
                  key={supplier.id}
                  className="space-y-2.5 px-4 py-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <NameCell supplier={supplier} />
                    <RowActionsMenu
                      dir={i18n.dir()}
                      label={t(
                        "common.actionsFor",
                        {
                          name: supplier.name,
                        },
                      )}
                      items={actions.itemsFor(
                        supplier,
                      )}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 ps-12">
                    <SupplierStatusBadge
                      status={supplier.status}
                    />
                    {supplier.phone && (
                      <span
                        dir="ltr"
                        className="inline-flex items-center gap-1 type-caption text-fg-secondary"
                      >
                        <Phone
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        {supplier.phone}
                      </span>
                    )}
                    <span className="type-caption text-fg-secondary">
                      {t("suppliers.terms", {
                        count:
                          supplier.paymentTermsDays,
                      })}
                    </span>
                  </div>
                </li>
              ),
            )}
          </ul>
        </div>
      </ListPageTemplate>

      <SupplierFormSheet
        open={creating}
        onOpenChange={setCreating}
        supplier={null}
        onCreated={(supplier) =>
          navigate(
            `/purchasing/suppliers/${supplier.id}`,
          )
        }
      />

      {actions.dialogs}
    </>
  );
}

/*
 * Initials, name (link to the page), the
 * SUP number and the category under it.
 */
function NameCell({
  supplier,
}: {
  supplier: Supplier;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar
        name={supplier.name}
        size="sm"
      />
      <div className="min-w-0">
        <Link
          to={`/purchasing/suppliers/${supplier.id}`}
          className="
            block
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
          <bdi>
            {supplier.name}
          </bdi>
        </Link>
        <p className="truncate type-caption text-fg-muted">
          <span dir="ltr">
            {supplier.code}
          </span>
          {supplier.category
            ? ` · ${supplier.category}`
            : ""}
        </p>
      </div>
    </div>
  );
}

/*
 * The supplier's payables account (its
 * statement); "made with the first receipt"
 * while accounting isn't set up.
 */
function AccountCell({
  supplier,
}: {
  supplier: Supplier;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  if (!supplier.payableAccountId) {
    return (
      <span className="type-caption text-fg-muted">
        {t("suppliers.accountPending")}
      </span>
    );
  }

  return (
    <Link
      to={`/accounting/general-ledger?account=${supplier.payableAccountId}`}
      className="inline-flex items-center gap-1.5 rounded-sm type-body-sm text-fg transition-colors hover:text-brand-primary"
    >
      <span
        dir="ltr"
        className="font-mono font-semibold text-brand-primary"
      >
        {supplier.payableAccountCode}
      </span>
      <span className="truncate text-fg-secondary">
        {t("suppliers.statement")}
      </span>
    </Link>
  );
}
