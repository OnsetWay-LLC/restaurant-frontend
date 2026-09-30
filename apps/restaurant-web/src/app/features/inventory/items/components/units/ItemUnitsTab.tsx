import {
  useState,
} from "react";

import {
  Anchor,
  Eye,
  History,
  Info,
  Layers,
  Package,
  Pencil,
  Plus,
  Replace,
  Ruler,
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
  EmptyState,
  ErrorState,
  IconTile,
  InfoBanner,
  RowActionsMenu,
  Skeleton,
  TreeList,
  type RowActionItem,
  type TreeListNode,
} from "@onsetway/ui";

import {
  formatQty,
  isolate,
} from "../../../inventory-format";

import {
  INV,
  UOM,
} from "../../../inventory-permissions";

import {
  useMovements,
} from "../../../stock/stock.queries";

import {
  baseLinkOf,
  currentLinks,
  operationalRolesOf,
} from "../../../uom/uom-logic";

import {
  useItemUnits,
} from "../../../uom/uom.queries";

import type {
  ItemUnit,
} from "../../../uom/uom.types";

import {
  useInventoryLookups,
} from "../../../use-inventory-lookups";

import type {
  Item,
} from "../../items.types";

import {
  AddItemUnitSheet,
} from "./AddItemUnitSheet";

import {
  ConversionCard,
  DefaultUnitsCard,
  DensityCard,
  UnitsCard,
} from "./UnitCards";

import {
  ChangeBaseUnitDialog,
  DualDisplayDialog,
  FactorHistorySheet,
  ReviseFactorDialog,
} from "./UnitLinkDialogs";

const ROLE_VARIANT = {
  purchase: "success",
  issue: "warning",
  sale: "info",
} as const;

/*
 * ==========================================
 * ITEM — UNITS TAB
 * ==========================================
 *
 * UOM-contract.md §5–§16, loaded as §21 says:
 * the item's units first (uom.item-unit.view),
 * the rest when shown (…configure).
 *
 *  ● Piece          base
 *  └─● Box   = 24 pieces          Issue   ⋯
 *    └─● Carton = 10 boxes (240)  Purchase ⋯
 *
 * - add a unit (simple or a pack inside
 *   another), change a factor (+ history),
 *   show in two units, change the base unit
 *   (only before the first movement)
 * - default units for buying / taking out /
 *   selling
 * - density (weight ↔ volume)
 * - try a conversion (uom.convert.view)
 *
 * Without …configure: read-only.
 */
export function ItemUnitsTab({
  item,
}: {
  item: Item;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const canConfigure =
    useCan(UOM.itemUnitConfigure);

  const canConvert =
    useCan(UOM.convertView);

  const canViewMovements =
    useCan(INV.movementView);

  const query =
    useItemUnits(item.id);

  /*
   * Any movement locks the base unit (§19).
   */
  const movements =
    useMovements(
      {
        page: 1,
        limit: 1,
        itemId: item.id,
      },
      canViewMovements &&
        canConfigure,
    );

  const hasMovements =
    movements.data
      ? movements.data.total > 0
      : null;

  const [
    adding,
    setAdding,
  ] =
    useState(false);

  const [
    changingBase,
    setChangingBase,
  ] =
    useState(false);

  const [
    revising,
    setRevising,
  ] =
    useState<ItemUnit | null>(null);

  const [
    history,
    setHistory,
  ] =
    useState<ItemUnit | null>(null);

  const [
    dual,
    setDual,
  ] =
    useState<ItemUnit | null>(null);

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="space-y-3"
      >
        <Skeleton className="h-16 rounded-card" />
        <Skeleton className="h-16 rounded-card" />
        <Skeleton className="h-40 rounded-card" />
      </div>
    );
  }

  if (query.isError) {
    return (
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
    );
  }

  const links =
    currentLinks(query.data);

  /*
   * Density links weight and volume (§14):
   * pointless for a counted item (pieces).
   * Unknown kind (no category access) → show.
   */
  const baseDimension =
    lookups.categoryById.get(
      lookups.unitById.get(
        item.baseUomId,
      )?.categoryId ?? "",
    )?.dimension;

  const densityApplies =
    !baseDimension ||
    baseDimension === "weight" ||
    baseDimension === "volume";

  const baseLink =
    baseLinkOf(links);

  const baseShort =
    lookups.unitShort(
      item.baseUomId,
    );

  const linkById =
    new Map(
      links.map((link) => [
        link.id,
        link,
      ]),
    );

  const menuFor =
    (link: ItemUnit): RowActionItem[] => {
      if (!canConfigure) {
        return [];
      }

      const isBase =
        link.roles.includes("base");

      const items: RowActionItem[] = [];

      if (isBase) {
        items.push({
          id: "base",
          label: t("itemUnits.actions.changeBase"),
          icon: <Replace />,
          onSelect: () =>
            setChangingBase(true),
        });
      } else {
        items.push(
          {
            id: "revise",
            label: t("itemUnits.actions.revise"),
            icon: <Pencil />,
            onSelect: () =>
              setRevising(link),
          },
          {
            id: "history",
            label: t("itemUnits.actions.history"),
            icon: <History />,
            onSelect: () =>
              setHistory(link),
          },
        );
      }

      items.push({
        id: "dual",
        label: t("itemUnits.actions.dual"),
        icon: <Eye />,
        separatorBefore: true,
        onSelect: () =>
          setDual(link),
      });

      return items;
    };

  const nodes: TreeListNode[] =
    links.map((link) => {
      const isBase =
        link.roles.includes("base");

      const parent =
        link.parentLinkId
          ? linkById.get(
              link.parentLinkId,
            )
          : undefined;

      const name =
        lookups.unitName(
          link.unitId,
        );

      /*
       * "1 box = 24 pieces" (inside its
       * parent) and, when that isn't the
       * base, the total in the base unit.
       */
      const line =
        isBase
          ? t("itemUnits.baseLine")
          : parent &&
              link.factorToParent &&
              !parent.roles.includes(
                "base",
              )
            ? t("itemUnits.packLine", {
                unit: isolate(name),
                factor: formatQty(
                  link.factorToParent,
                  lookups.locale,
                ),
                parent: isolate(
                  lookups.unitShort(
                    parent.unitId,
                  ),
                ),
                total: formatQty(
                  link.factorToBase,
                  lookups.locale,
                ),
                base: isolate(baseShort),
              })
            : t("itemUnits.simpleLine", {
                unit: isolate(name),
                factor: formatQty(
                  link.factorToBase,
                  lookups.locale,
                ),
                base: isolate(baseShort),
              });

      const menu =
        menuFor(link);

      return {
        id: link.id,
        parentId: isBase
          ? null
          : (link.parentLinkId ??
            baseLink?.id ??
            null),
        emphasis: isBase,
        content: (
          <div className="flex min-w-0 items-center gap-3">
            <IconTile
              icon={
                isBase ? (
                  <Anchor />
                ) : link.parentLinkId &&
                  parent &&
                  !parent.roles.includes(
                    "base",
                  ) ? (
                  <Layers />
                ) : (
                  <Package />
                )
              }
              size="sm"
              className={
                isBase
                  ? "bg-brand-primary text-action-primary-fg"
                  : undefined
              }
            />
            <div className="min-w-0">
              <p className="truncate type-body-sm font-semibold text-fg">
                {name}{" "}
                <span className="font-normal text-fg-muted">
                  ({lookups.unitShort(
                    link.unitId,
                  )})
                </span>
              </p>
              <p className="truncate type-caption text-fg-secondary">
                {line}
              </p>
              {link.showDualDisplay &&
                link.dualDisplayUnitId && (
                  <p className="truncate type-caption text-info">
                    {t("itemUnits.dualOn", {
                      unit: lookups.unitShort(
                        link.dualDisplayUnitId,
                      ),
                    })}
                  </p>
                )}
            </div>
          </div>
        ),
        aside: (
          <>
            <div className="hidden flex-wrap justify-end gap-1.5 sm:flex">
              {isBase && (
                <Badge variant="primary">
                  {t("itemUnits.base")}
                </Badge>
              )}
              {operationalRolesOf(link).map(
                (role) => (
                  <Badge
                    key={role}
                    variant={
                      ROLE_VARIANT[role]
                    }
                  >
                    {t(
                      `roles.${role}.label`,
                    )}
                  </Badge>
                ),
              )}
            </div>
            {menu.length > 0 && (
              <RowActionsMenu
                dir={i18n.dir()}
                label={t(
                  "itemUnits.actionsFor",
                  {
                    unit: name,
                  },
                )}
                items={menu}
              />
            )}
          </>
        ),
      };
    });

  return (
    <div className="space-y-5">
      {!canConfigure && (
        <InfoBanner
          tone="neutral"
          icon={<Info />}
          title={t(
            "itemUnits.readOnly",
          )}
        />
      )}

      <UnitsCard
        icon={<Ruler />}
        title={t("itemUnits.title")}
        description={t(
          "itemUnits.description",
          {
            base: lookups.unitName(
              item.baseUomId,
            ),
          },
        )}
        action={
          canConfigure && (
            <Button
              size="sm"
              onClick={() =>
                setAdding(true)
              }
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("itemUnits.add.button")}
            </Button>
          )
        }
      >
        {nodes.length === 0 ? (
          <EmptyState
            icon={
              <Ruler
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("itemUnits.empty")}
          />
        ) : (
          <TreeList
            aria-label={t(
              "itemUnits.treeLabel",
              {
                item: item.name,
              },
            )}
            nodes={nodes}
          />
        )}

        {links.length === 1 &&
          canConfigure && (
            <p className="mt-3 type-body-sm text-fg-secondary">
              {t("itemUnits.onlyBaseHint", {
                base: baseShort,
              })}
            </p>
          )}
      </UnitsCard>

      <DefaultUnitsCard
        item={item}
        links={links}
        canConfigure={canConfigure}
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <DensityCard
          item={item}
          canConfigure={
            canConfigure &&
            densityApplies
          }
        />
        <ConversionCard
          item={item}
          links={links}
          canConvert={canConvert}
        />
      </div>

      <AddItemUnitSheet
        open={adding}
        onOpenChange={setAdding}
        item={item}
        links={links}
      />

      {changingBase && (
        <ChangeBaseUnitDialog
          item={item}
          hasMovements={hasMovements}
          onOpenChange={setChangingBase}
        />
      )}

      {revising && (
        <ReviseFactorDialog
          key={revising.id}
          item={item}
          link={revising}
          onOpenChange={(open) => {
            if (!open) {
              setRevising(null);
            }
          }}
        />
      )}

      <FactorHistorySheet
        item={item}
        link={history}
        onOpenChange={(open) => {
          if (!open) {
            setHistory(null);
          }
        }}
      />

      {dual && (
        <DualDisplayDialog
          key={dual.id}
          item={item}
          link={dual}
          links={links}
          onOpenChange={(open) => {
            if (!open) {
              setDual(null);
            }
          }}
        />
      )}
    </div>
  );
}
