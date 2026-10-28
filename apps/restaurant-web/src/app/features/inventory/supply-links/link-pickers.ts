import {
  useMemo,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import type {
  ComboboxOption,
} from "@onsetway/ui";

import {
  sortLinkOptions,
} from "./supply-links-logic";

import {
  useLinkSources,
  useLinkTargets,
  useSupplierTargets,
} from "./supply-links.queries";

import type {
  LinkOption,
} from "./supply-links.types";

/*
 * ==========================================
 * PICKERS THAT FOLLOW THE SUPPLY LINKS (D9)
 * ==========================================
 *
 * Transfers: pick "From" first; "To" lists
 * only the warehouses it is linked to
 * (GET …/targets). Receiving from a
 * supplier: the warehouses that supplier may
 * deliver to (GET …/supplier-targets).
 *
 * Priority 1 first; frozen ones shown but
 * disabled. A saved value that lost its link
 * stays in the list (so the field isn't
 * blank) and is flagged.
 */
function toComboboxOptions(
  options: readonly LinkOption[],
  currentId: string,
  currentName: string | undefined,
  frozenLabel: (name: string) => string,
  noLinkLabel: (name: string) => string,
): ComboboxOption[] {
  const list: ComboboxOption[] = sortLinkOptions(options, i18n.resolvedLanguage ?? "en").map((option) => ({
    value: option.warehouseId,
    label: option.frozen ? frozenLabel(option.name) : option.name,
    description: option.branchName ?? undefined,
    disabled: option.frozen,
  }));

  if (currentId && !list.some((option) => option.value === currentId)) {
    list.unshift({
      value: currentId,
      label: noLinkLabel(currentName ?? ""),
      disabled: true,
    });
  }

  return list;
}

export interface LinkedPicker {
  options: ComboboxOption[];
  isLoading: boolean;

  /*
   * A source is chosen but links nowhere.
   */
  isEmpty: boolean;

  /*
   * The current value has no active link.
   */
  currentUnlinked: boolean;

  /*
   * Is this id one of the linked ones?
   */
  allows: (warehouseId: string) => boolean;

  /*
   * The linked warehouse behind an id (its
   * name and type, even when it isn't one
   * of mine).
   */
  find: (warehouseId: string) => LinkOption | undefined;
}

function usePicker(
  query: { data?: LinkOption[]; isFetching: boolean },
  enabled: boolean,
  currentId: string,
  currentName: string | undefined,
): LinkedPicker {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return useMemo(
    () => {
      const data = query.data ?? [];
      const allowed = new Set(data.filter((option) => !option.frozen).map((option) => option.warehouseId));

      return {
        options: enabled
          ? toComboboxOptions(
              data,
              currentId,
              currentName,
              (name) => t("movements.form.frozenOption", { name }),
              (name) => t("supplyLinks.picker.noLink", { name }),
            )
          : [],
        isLoading: enabled && query.isFetching && !query.data,
        isEmpty: enabled && Boolean(query.data) && data.length === 0,
        currentUnlinked: enabled && Boolean(query.data) && Boolean(currentId) && !allowed.has(currentId),
        allows: (warehouseId: string) => allowed.has(warehouseId),
        find: (warehouseId: string) => data.find((option) => option.warehouseId === warehouseId),
      };
    },
    [query.data, query.isFetching, enabled, currentId, currentName, t],
  );
}

/*
 * "To" for a transfer / template.
 */
export function useTransferDestinations(
  sourceWarehouseId: string,
  currentId: string,
  currentName?: string,
): LinkedPicker {
  return usePicker(
    useLinkTargets(sourceWarehouseId),
    Boolean(sourceWarehouseId),
    currentId,
    currentName,
  );
}

/*
 * Where a supplier may deliver ("" = no
 * supplier chosen yet).
 */
export function useSupplierWarehouses(
  supplierId: string,
  currentId: string,
  currentName?: string,
): LinkedPicker {
  return usePicker(
    useSupplierTargets(supplierId),
    Boolean(supplierId),
    currentId,
    currentName,
  );
}

/*
 * "From" when "To" is known first (e.g.
 * "Request a transfer to this warehouse"):
 * only warehouses linked to send there.
 */
export function useTransferSources(
  targetWarehouseId: string,
  currentId: string,
  currentName?: string,
): LinkedPicker {
  return usePicker(
    useLinkSources(targetWarehouseId),
    Boolean(targetWarehouseId),
    currentId,
    currentName,
  );
}
