import {
  useMemo,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  formatQty,
  isolate,
} from "../inventory-format";

import {
  UOM,
} from "../inventory-permissions";

import type {
  KnownItem,
} from "../stock/stock.types";

import type {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  currentLinks,
} from "./uom-logic";

import {
  useItemUnits,
} from "./uom.queries";

/*
 * ==========================================
 * UNITS PEOPLE CAN TYPE A QUANTITY IN
 * ==========================================
 *
 * The item's base unit + every unit linked
 * to it now (UOM §6):
 *   "Kilogram (base)"
 *   "Carton — 1 = 24 kg"
 *
 * Without uom.item-unit.view: the base unit
 * only. Used by every form that takes a
 * quantity (movement, move between shelves,
 * vouchers…).
 */
export function useItemUnitOptions(
  item: Pick<KnownItem, "id" | "baseUomId"> | null,
  lookups: ReturnType<typeof useInventoryLookups>,
) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const canViewItemUnits =
    useCan(UOM.itemUnitView);

  const linksQuery =
    useItemUnits(
      item?.id ?? null,
      canViewItemUnits,
    );

  const links =
    useMemo(
      () =>
        currentLinks(
          linksQuery.data ?? [],
        ),
      [linksQuery.data],
    );

  const options =
    useMemo(
      () => {
        if (!item) {
          return [];
        }

        const baseShort =
          lookups.unitShort(
            item.baseUomId,
          );

        const fromLinks =
          links.map(
            (link) => {
              const name =
                lookups.unitName(
                  link.unitId,
                );

              return {
                value: link.unitId,
                label:
                  link.unitId ===
                  item.baseUomId
                    ? t("movements.form.unitBase", {
                        name,
                      })
                    : t("movements.form.unitOption", {
                        name: isolate(name),
                        factor: formatQty(
                          link.factorToBase,
                          lookups.locale,
                        ),
                        base: isolate(baseShort),
                      }),
              };
            },
          );

        return fromLinks.some(
          (option) =>
            option.value ===
            item.baseUomId,
        )
          ? fromLinks
          : [
              {
                value: item.baseUomId,
                label: t("movements.form.unitBase", {
                  name: lookups.unitName(
                    item.baseUomId,
                  ),
                }),
              },
              ...fromLinks,
            ];
      },
      [item, links, lookups, t],
    );

  return {
    links,
    options,
  };
}
