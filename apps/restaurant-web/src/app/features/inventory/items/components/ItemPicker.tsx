import {
  useMemo,
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  type ComboboxOption,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../../../lib/use-debounced-value";

import type {
  KnownItem,
} from "../../stock/stock.types";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  useItems,
} from "../items.queries";

/*
 * ==========================================
 * ITEM PICKER
 * ==========================================
 *
 * With inv.item.configure: server search on
 * active items as people type
 * (GET /inventory/items?status=active&search=,
 * Items §3) — a brand-new item with no
 * movement yet is found too.
 *
 * Without it: items from the balances list
 * (only items that already moved) — the
 * caller says so.
 *
 * Archived items are never offered (they
 * take no new movement).
 *
 * `stock`: only these items, each with what's
 * available (a transfer's sending warehouse).
 */
export interface StockPickList {
  items: readonly (KnownItem & { availableLabel: string })[];
  isLoading: boolean;
  emptyLabel: string;
}

export function ItemPicker({
  id,
  value,
  selected,
  onSelect,
  onBlur,
  isInvalid,
  placeholder,
  stock,
  disabled,
}: {
  id?: string;
  value: string;

  /*
   * The chosen item, to keep its name while
   * the search list changes.
   */
  selected: KnownItem | null;

  onSelect: (item: KnownItem | null) => void;
  onBlur?: () => void;
  isInvalid?: boolean;
  placeholder: string;
  stock?: StockPickList;
  disabled?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const [
    query,
    setQuery,
  ] =
    useState("");

  const search =
    useDebouncedValue(
      query,
      250,
    );

  const remote =
    useItems(
      {
        page: 1,
        limit: 20,
        status: "active",
        search,
      },
      lookups.canListItems && !stock,
    );

  const found =
    useMemo<KnownItem[]>(
      () =>
        stock
          ? [...stock.items]
          : lookups.canListItems
          ? (remote.data?.items ?? []).map(
              (item) => ({
                id: item.id,
                name: item.name,
                sku: item.sku,
                baseUomId: item.baseUomId,
                status: item.status,
              }),
            )
          : lookups.items.filter(
              (item) =>
                item.status !== "archived",
            ),
      [stock, lookups.canListItems, lookups.items, remote.data],
    );

  const options =
    useMemo<ComboboxOption[]>(
      () =>
        found.map(
          (item) => ({
            value: item.id,
            label: item.name,
            description: [
              item.sku,
              "availableLabel" in item
                ? String(item.availableLabel)
                : lookups.unitOf(item.baseUomId)?.name,
            ]
              .filter(Boolean)
              .join(" · "),
            keywords: item.sku
              ? [item.sku]
              : [],
          }),
        ),
      [found, lookups],
    );

  return (
    <Combobox
      id={id}
      options={options}
      value={value}
      selectedLabel={
        selected?.name
      }
      onValueChange={(next) =>
        onSelect(
          found.find(
            (item) =>
              item.id === next,
          ) ?? null,
        )
      }
      disabled={disabled}
      onQueryChange={
        lookups.canListItems && !stock
          ? setQuery
          : undefined
      }
      isLoading={
        stock
          ? stock.isLoading
          : lookups.canListItems &&
            (remote.isFetching ||
              query !== search)
      }
      loadingLabel={t(
        "items.picker.searching",
      )}
      onBlur={onBlur}
      isInvalid={isInvalid}
      placeholder={placeholder}
      emptyLabel={
        stock
          ? stock.emptyLabel
          : lookups.canListItems
          ? t("items.picker.noMatches")
          : t("movements.form.noItems")
      }
    />
  );
}
