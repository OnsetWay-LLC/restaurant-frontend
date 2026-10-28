import {
  useMemo,
  useState,
} from "react";

import {
  Layers,
  Lock,
  Pencil,
  Plus,
  Power,
  PowerOff,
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
  ChoiceChip,
  DataTable,
  IconTile,
  RowActionsMenu,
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
  UOM,
} from "../../inventory/inventory-permissions";

import {
  categoryLabel,
} from "../../inventory/uom/uom-logic";

import {
  useCategories,
  useUpdateCategory,
} from "../../inventory/uom/uom.queries";

import {
  UOM_DIMENSIONS,
  type UomCategory,
  type UomDimension,
} from "../../inventory/uom/uom.types";

import {
  useInventoryLookups,
} from "../../inventory/use-inventory-lookups";

import {
  CategoryFormSheet,
} from "./components/CategoryFormSheet";

import {
  ToggleActiveDialog,
} from "./components/ToggleActiveDialog";

import {
  UomSettingsTabs,
} from "./components/UomSettingsTabs";

import {
  DIMENSION_ICON,
} from "./uom-style";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * UNIT CATEGORIES — /settings/uom/categories
 * ==========================================
 *
 * GET /units-of-measure/categories
 * (uom.category.view, UOM §3.1) — paged
 * { items, total } (v1.1), A→Z, filtered by
 * kind (dimension). Turned-off categories are
 * listed, marked off.
 *
 * - kind chips (weight, volume, count…)
 * - each row: name, kind, base unit, how
 *   many units, system / custom, status;
 *   ⋯ rename, turn on / off (custom only —
 *   system categories are read-only, §3.3)
 * - "New category" (uom.category.create)
 */
export function UnitCategoriesPage() {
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
    useCan(UOM.categoryConfigure);

  const list =
    useListUrlState([
      "dimension",
    ]);

  const dimension =
    UOM_DIMENSIONS.includes(
      list.filters.dimension as UomDimension,
    )
      ? (list.filters.dimension as UomDimension)
      : undefined;

  const query =
    useCategories({
      page: list.page,
      limit: PAGE_SIZE,
      dimension,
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
    useState<UomCategory | null>(null);

  const [
    toggling,
    setToggling,
  ] =
    useState<UomCategory | null>(null);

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

  const unitCount =
    useMemo(
      () => {
        const counts =
          new Map<string, number>();

        for (const unit of lookups.units) {
          counts.set(
            unit.categoryId,
            (counts.get(unit.categoryId) ?? 0) + 1,
          );
        }

        return counts;
      },
      [lookups.units],
    );

  const menuFor =
    (category: UomCategory): RowActionItem[] => {
      if (category.isSystem) {
        return [
          {
            id: "system",
            label: t(
              "categories.systemReadOnly",
            ),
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
          label: t("categories.actions.rename"),
          icon: <Pencil />,
          onSelect: () =>
            setEditing(category),
        },
        {
          id: "toggle",
          label: category.isActive
            ? t("toggle.deactivate")
            : t("toggle.activate"),
          icon: category.isActive ? (
            <PowerOff />
          ) : (
            <Power />
          ),
          destructive:
            category.isActive,
          separatorBefore: true,
          onSelect: () =>
            setToggling(category),
        },
      ];
    };

  const columns =
    useMemo<DataTableColumnDef<UomCategory>[]>(
      () => [
        {
          id: "name",
          header: t("categories.columns.name"),
          cell: ({ row }) => (
            <CategoryNameCell
              category={row.original}
            />
          ),
        },
        {
          id: "base",
          header: t("categories.columns.base"),
          cell: ({ row }) =>
            row.original.baseUnitId ? (
              <span className="inline-flex items-center gap-2 type-body-sm text-fg">
                {lookups.unitName(
                  row.original.baseUnitId,
                )}
                <Badge>
                  {lookups.unitShort(
                    row.original.baseUnitId,
                  )}
                </Badge>
              </span>
            ) : (
              <span className="type-body-sm text-fg-muted">
                {t("categories.noBase")}
              </span>
            ),
        },
        {
          id: "units",
          header: t("categories.columns.units"),
          cell: ({ row }) => (
            <span className="type-body-sm tabular-nums text-fg-secondary">
              {t("categories.unitCount", {
                count:
                  unitCount.get(
                    row.original.id,
                  ) ?? 0,
              })}
            </span>
          ),
        },
        {
          id: "status",
          header: t("categories.columns.status"),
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
      [t, lookups, unitCount, canConfigure],
    );

  const createButton = (
    <Can permission={UOM.categoryCreate}>
      <Button
        onClick={() =>
          setCreating(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("categories.add")}
      </Button>
    </Can>
  );

  return (
    <>
      <ListPageTemplate
        title={t("settings.title")}
        description={t(
          "categories.description",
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

            <div
              role="group"
              aria-label={t(
                "categories.filters.dimension",
              )}
              className="flex flex-wrap gap-2"
            >
              <ChoiceChip
                selected={!dimension}
                onClick={() =>
                  list.setFilter(
                    "dimension",
                    null,
                  )
                }
              >
                {t("categories.filters.all")}
              </ChoiceChip>
              {UOM_DIMENSIONS.map(
                (value) => {
                  const Icon =
                    DIMENSION_ICON[value];

                  return (
                    <ChoiceChip
                      key={value}
                      icon={<Icon />}
                      selected={
                        dimension === value
                      }
                      onClick={() =>
                        list.setFilter(
                          "dimension",
                          dimension === value
                            ? null
                            : value,
                        )
                      }
                    >
                      {t(
                        `dimensions.${value}`,
                      )}
                    </ChoiceChip>
                  );
                },
              )}
            </div>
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
        isFiltered={Boolean(
          dimension,
        )}
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Layers
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(
            "categories.empty.title",
          ),
          description: t(
            "categories.empty.description",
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
              (category) => {
                const items =
                  menuFor(category);

                return (
                  <li
                    key={category.id}
                    className="space-y-2 px-4 py-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <CategoryNameCell
                        category={category}
                      />
                      {items.length > 0 && (
                        <RowActionsMenu
                          dir={i18n.dir()}
                          label={t(
                            "common.actionsFor",
                            {
                              name: category.name,
                            },
                          )}
                          items={items}
                        />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 ps-12">
                      <StatusBadge
                        status={
                          category.isActive
                            ? "active"
                            : "inactive"
                        }
                      >
                        {category.isActive
                          ? t("status.active")
                          : t("status.inactive")}
                      </StatusBadge>
                      <span className="type-caption text-fg-secondary">
                        {t("categories.unitCount", {
                          count:
                            unitCount.get(
                              category.id,
                            ) ?? 0,
                        })}
                      </span>
                    </div>
                  </li>
                );
              },
            )}
          </ul>
        </div>
      </ListPageTemplate>

      <CategoryFormSheet
        open={creating}
        onOpenChange={setCreating}
        category={null}
      />

      <CategoryFormSheet
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
          }
        }}
        category={editing}
      />

      {toggling && (
        <CategoryToggle
          key={toggling.id}
          category={toggling}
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

function CategoryToggle({
  category,
  onOpenChange,
}: {
  category: UomCategory;
  onOpenChange: (open: boolean) => void;
}) {
  const update =
    useUpdateCategory(category.id);

  return (
    <ToggleActiveDialog
      kind="category"
      name={category.name}
      isActive={category.isActive}
      onToggle={(next) =>
        update.mutateAsync({
          is_active: next,
        })
      }
      onOpenChange={onOpenChange}
    />
  );
}

function CategoryNameCell({
  category,
}: {
  category: UomCategory;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const Icon =
    DIMENSION_ICON[
      category.dimension
    ] ?? Layers;

  return (
    <div className="flex min-w-0 items-center gap-3">
      <IconTile
        icon={<Icon />}
        size="md"
        shape="circle"
        className={
          category.isActive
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
              category.isActive
                ? "text-fg"
                : "text-fg-secondary"
            }
          `}
        >
          {categoryLabel(
            category,
            t,
          )}
        </p>
        <p className="truncate type-caption text-fg-muted">
          {t(
            `dimensions.${category.dimension}`,
          )}
        </p>
      </div>
    </div>
  );
}
