import {
  useMemo,
  useState,
} from "react";

import {
  CheckCircle2,
  Lock,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Ruler,
  Sparkles,
} from "lucide-react";

import {
  Can,
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  DataTable,
  FormField,
  IconTile,
  RowActionsMenu,
  SegmentedControl,
  StatTile,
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
  formatQty,
  isolate,
} from "../../inventory/inventory-format";

import {
  UOM,
} from "../../inventory/inventory-permissions";

import {
  categoryLabel,
  unitLabel,
} from "../../inventory/uom/uom-logic";

import {
  useUnitsPage,
  useUpdateUnit,
} from "../../inventory/uom/uom.queries";

import type {
  Unit,
} from "../../inventory/uom/uom.types";

import {
  useInventoryLookups,
} from "../../inventory/use-inventory-lookups";

import {
  ToggleActiveDialog,
} from "./components/ToggleActiveDialog";

import {
  UnitFormSheet,
} from "./components/UnitFormSheet";

import {
  UomSettingsTabs,
} from "./components/UomSettingsTabs";

import {
  DIMENSION_ICON,
} from "./uom-style";

const PAGE_SIZE = 20;

const STATUSES = [
  "all",
  "active",
  "inactive",
] as const;

/*
 * ==========================================
 * UNITS — /settings/uom/units
 * ==========================================
 *
 * GET /units-of-measure/units (uom.unit.view,
 * UOM §4.1) — paged on the server, filtered by
 * category and on / off (is_active).
 *
 * - tiles: all units, in use (active), your
 *   own (custom)
 * - each row: name + symbol, category, how
 *   big it is ("1 bag = 25 kg"), decimals,
 *   system / custom, status; ⋯ edit, turn
 *   on / off (custom units only — system
 *   units are read-only, §4.3)
 * - "New unit" (uom.unit.create)
 */
export function UnitsSettingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const canConfigure =
    useCan(UOM.unitConfigure);

  const list =
    useListUrlState([
      "category",
      "status",
    ]);

  const status =
    STATUSES.includes(
      list.filters.status as (typeof STATUSES)[number],
    )
      ? (list.filters.status as (typeof STATUSES)[number])
      : "all";

  const query =
    useUnitsPage({
      page: list.page,
      limit: PAGE_SIZE,
      categoryId:
        list.filters.category,
      isActive:
        status === "all"
          ? undefined
          : status === "active",
    });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const [
    editing,
    setEditing,
  ] =
    useState<Unit | null>(null);

  const [
    toggling,
    setToggling,
  ] =
    useState<Unit | null>(null);

  const rows =
    useMemo(
      () => query.data?.items ?? [],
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

  const all =
    lookups.units;

  const menuFor =
    (unit: Unit): RowActionItem[] => {
      if (unit.isSystem) {
        return [
          {
            id: "system",
            label: t("units.systemReadOnly"),
            icon: <Lock />,
            disabled: true,
            onSelect: () => {},
          },
        ];
      }

      if (!canConfigure) {
        return [];
      }

      return [
        {
          id: "edit",
          label: t("units.actions.edit"),
          icon: <Pencil />,
          onSelect: () =>
            setEditing(unit),
        },
        {
          id: "toggle",
          label: unit.isActive
            ? t("toggle.deactivate")
            : t("toggle.activate"),
          icon: unit.isActive ? (
            <PowerOff />
          ) : (
            <Power />
          ),
          destructive: unit.isActive,
          separatorBefore: true,
          onSelect: () =>
            setToggling(unit),
        },
      ];
    };

  const columns =
    useMemo<DataTableColumnDef<Unit>[]>(
      () => [
        {
          id: "unit",
          header: t("units.columns.unit"),
          cell: ({ row }) => (
            <UnitNameCell
              unit={row.original}
            />
          ),
        },
        {
          id: "category",
          header: t("units.columns.category"),
          cell: ({ row }) => {
            const category =
              lookups.categoryById.get(
                row.original.categoryId,
              );

            if (!category) {
              return (
                <span className="text-fg-muted">
                  —
                </span>
              );
            }

            const Icon =
              DIMENSION_ICON[
                category.dimension
              ];

            return (
              <span className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary">
                <Icon
                  aria-hidden="true"
                  className="size-3.5"
                />
                {categoryLabel(
                  category,
                  t,
                )}
              </span>
            );
          },
        },
        {
          id: "size",
          header: t("units.columns.size"),
          cell: ({ row }) => (
            <UnitSizeCell
              unit={row.original}
            />
          ),
        },
        {
          id: "precision",
          header: t("units.columns.precision"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg-secondary">
              {row.original.allowFractional
                ? t("units.decimalsOption", {
                    count:
                      row.original.decimalPlaces,
                  })
                : t("units.wholeOnly")}
            </span>
          ),
        },
        {
          id: "status",
          header: t("units.columns.status"),
          cell: ({ row }) => (
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge
                status={
                  row.original.isActive
                    ? "active"
                    : "inactive"
                }
              >
                {row.original.isActive
                  ? t("status.active")
                  : t("status.inactive")}
              </StatusBadge>
              {row.original.isSystem ? (
                <Badge>
                  {t("units.system")}
                </Badge>
              ) : (
                <Badge variant="primary">
                  {t("units.custom")}
                </Badge>
              )}
            </div>
          ),
        },
        {
          id: "actions",
          header: () => (
            <span className="sr-only">
              {t("common.actions")}
            </span>
          ),
          cell: ({ row }) => {
            const items =
              menuFor(row.original);

            return items.length > 0 ? (
              <div className="flex justify-end">
                <RowActionsMenu
                  dir={i18n.dir()}
                  label={t(
                    "common.actionsFor",
                    {
                      name: row.original.name,
                    },
                  )}
                  items={items}
                />
              </div>
            ) : null;
          },
        },
      ],
      // menuFor only changes with permissions
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, lookups, canConfigure],
    );

  const createButton = (
    <Can permission={UOM.unitCreate}>
      <Button
        onClick={() =>
          setCreating(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("units.add")}
      </Button>
    </Can>
  );

  return (
    <>
      <ListPageTemplate
        title={t("settings.title")}
        description={t(
          "units.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        primaryAction={
          createButton
        }
        summary={
          <div className="space-y-4">
            <UomSettingsTabs />
            {all.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-3">
                <StatTile
                  icon={<Ruler />}
                  label={t(
                    "units.summary.total",
                  )}
                  value={all.length}
                />
                <StatTile
                  icon={<CheckCircle2 />}
                  label={t(
                    "units.summary.active",
                  )}
                  value={
                    all.filter(
                      (unit) =>
                        unit.isActive,
                    ).length
                  }
                />
                <StatTile
                  icon={<Sparkles />}
                  label={t(
                    "units.summary.custom",
                  )}
                  value={
                    all.filter(
                      (unit) =>
                        !unit.isSystem,
                    ).length
                  }
                />
              </div>
            )}
          </div>
        }
        filters={
          <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-[36rem] lg:shrink-0">
            <FormField
              id="units-category"
              label={t(
                "units.filters.category",
              )}
              className="gap-1"
            >
              <Combobox
                id="units-category"
                options={[
                  {
                    value: "",
                    label: t(
                      "units.filters.allCategories",
                    ),
                  },
                  ...lookups.categories.map(
                    (category) => ({
                      value: category.id,
                      label: categoryLabel(
                        category,
                        t,
                      ),
                      description: t(
                        `dimensions.${category.dimension}`,
                      ),
                    }),
                  ),
                ]}
                value={
                  list.filters.category ??
                  ""
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "category",
                    value || null,
                  )
                }
                placeholder={t(
                  "units.filters.allCategories",
                )}
                emptyLabel={t(
                  "picker.noMatches",
                )}
              />
            </FormField>
            <FormField
              id="units-status"
              label={t(
                "units.filters.status",
              )}
              className="gap-1"
            >
              <SegmentedControl
                aria-label={t(
                  "units.filters.status",
                )}
                dir={i18n.dir()}
                value={status}
                onValueChange={(value) =>
                  list.setFilter(
                    "status",
                    value === "all"
                      ? null
                      : value,
                  )
                }
                options={STATUSES.map(
                  (value) => ({
                    value,
                    label: t(
                      `units.filters.${value}`,
                    ),
                  }),
                )}
              />
            </FormField>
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
          Boolean(
            list.filters.category,
          ) ||
          status !== "all"
        }
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Ruler
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(
            "units.empty.title",
          ),
          description: t(
            "units.empty.description",
          ),
          action:
            createButton,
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
              (unit) => {
                const items =
                  menuFor(unit);

                return (
                  <li
                    key={unit.id}
                    className="space-y-2 px-4 py-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <UnitNameCell
                        unit={unit}
                      />
                      {items.length > 0 && (
                        <RowActionsMenu
                          dir={i18n.dir()}
                          label={t(
                            "common.actionsFor",
                            {
                              name: unit.name,
                            },
                          )}
                          items={items}
                        />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 ps-12">
                      <StatusBadge
                        status={
                          unit.isActive
                            ? "active"
                            : "inactive"
                        }
                      >
                        {unit.isActive
                          ? t("status.active")
                          : t("status.inactive")}
                      </StatusBadge>
                      <UnitSizeCell
                        unit={unit}
                      />
                    </div>
                  </li>
                );
              },
            )}
          </ul>
        </div>
      </ListPageTemplate>

      <UnitFormSheet
        open={creating}
        onOpenChange={setCreating}
        unit={null}
        defaultCategoryId={
          list.filters.category
        }
      />

      <UnitFormSheet
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
          }
        }}
        unit={editing}
      />

      {toggling && (
        <UnitToggle
          key={toggling.id}
          unit={toggling}
          onOpenChange={(open) => {
            if (!open) {
              setToggling(null);
            }
          }}
        />
      )}
    </>
  );
}

function UnitToggle({
  unit,
  onOpenChange,
}: {
  unit: Unit;
  onOpenChange: (open: boolean) => void;
}) {
  const update =
    useUpdateUnit(unit.id);

  return (
    <ToggleActiveDialog
      kind="unit"
      name={unit.name}
      isActive={unit.isActive}
      onToggle={(next) =>
        update.mutateAsync({
          is_active: next,
        })
      }
      onOpenChange={onOpenChange}
    />
  );
}

function UnitNameCell({
  unit,
}: {
  unit: Unit;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const label =
    unitLabel(unit, t);

  return (
    <div className="flex min-w-0 items-center gap-3">
      <IconTile
        icon={
          unit.isSystem ? (
            <Lock />
          ) : (
            <Ruler />
          )
        }
        size="md"
        shape="circle"
        className={
          unit.isActive
            ? undefined
            : "opacity-60"
        }
      />
      <div className="min-w-0">
        <p
          className={`
            truncate
            font-semibold
            ${
              unit.isActive
                ? "text-fg"
                : "text-fg-secondary"
            }
          `}
        >
          {label.name}
        </p>
        <p
          dir="ltr"
          className="truncate font-mono type-caption text-fg-muted rtl:text-end"
        >
          {label.short}
        </p>
      </div>
    </div>
  );
}

/*
 * "1 bag = 25 kg"; the category's own base
 * unit says so.
 */
function UnitSizeCell({
  unit,
}: {
  unit: Unit;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const category =
    lookups.categoryById.get(
      unit.categoryId,
    );

  if (
    category?.baseUnitId ===
    unit.id
  ) {
    return (
      <Badge variant="primary">
        {t("units.categoryBase")}
      </Badge>
    );
  }

  const base =
    category?.baseUnitId
      ? lookups.unitShort(
          category.baseUnitId,
        )
      : null;

  return (
    <span className="type-body-sm tabular-nums text-fg-secondary">
      {base
        ? t("units.sizeLine", {
            unit: isolate(
              lookups.unitShort(
                unit.id,
              ),
            ),
            factor: formatQty(
              unit.factorToCategoryBase,
              lookups.locale,
            ),
            base: isolate(base),
          })
        : `× ${formatQty(
            unit.factorToCategoryBase,
            lookups.locale,
          )}`}
    </span>
  );
}
