import {
  useMemo,
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Combobox,
  Select,
} from "@onsetway/ui";

import {
  i18n,
} from "@onsetway/i18n";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  useAllUnits,
  useItemUnits,
} from "../inventory/uom/uom.queries";

import {
  useIngredientOptions,
  type CostLevel,
  type IngredientOption,
  type VersionStatus,
} from "./recipes-common";

import {
  levelTone,
} from "./recipes-logic";

/*
 * ==========================================
 * RECIPES — SHARED PIECES
 * ==========================================
 */
/*
 * A stock item, searched on the server. Items
 * made by a prep recipe say so.
 */
export function IngredientPicker({
  id,
  value,
  selectedLabel,
  isInvalid,
  disabled,
  onPick,
}: {
  id?: string;
  value: string;
  selectedLabel?: string;
  isInvalid?: boolean;
  disabled?: boolean;
  onPick: (option: IngredientOption) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const [
    query,
    setQuery,
  ] =
    useState("");

  const search =
    useDebouncedValue(query);

  const options =
    useIngredientOptions(search, !disabled);

  const rows =
    options.data ?? [];

  return (
    <Combobox
      id={id}
      aria-label={t("ingredients.item")}
      value={value}
      selectedLabel={selectedLabel}
      placeholder={t("ingredients.searchItem")}
      emptyLabel={t("ingredients.noItems")}
      loadingLabel={t("common.loading")}
      isLoading={options.isFetching}
      isInvalid={isInvalid}
      disabled={disabled}
      onQueryChange={setQuery}
      onValueChange={(next) => {
        const row = rows.find((option) => option.id === next);

        if (row) onPick(row);
      }}
      options={rows.map((row) => ({
        value: row.id,
        label: row.name,
        description: row.prep_recipe_name ? t("ingredients.madeBy", { name: row.prep_recipe_name }) : row.sku,
      }))}
    />
  );
}

/*
 * The units an item can be measured in, or every
 * active unit when there is no item (a menu
 * recipe's yield, e.g. pieces).
 */
export function UnitSelect({
  itemId,
  value,
  label,
  disabled,
  onChange,
}: {
  itemId?: string | null;
  value: string;
  label: string;
  disabled?: boolean;
  onChange: (unitId: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const all =
    useAllUnits();

  const linked =
    useItemUnits(itemId ?? null, Boolean(itemId));

  const options =
    useMemo(() => {
      const units = all.data ?? [];
      const links = (linked.data ?? []).filter((row) => row.isActive !== false);
      const kinds = new Set(links.flatMap((row) => units.find((unit) => unit.id === row.unitId)?.categoryId ?? []));

      /*
       * An item's own units, and any unit of the
       * same kind (grams for an item kept in kg):
       * the server converts those by itself.
       */
      const ids = itemId
        ? [...new Set([...links.map((row) => row.unitId), ...units.filter((unit) => unit.isActive && kinds.has(unit.categoryId)).map((unit) => unit.id)])]
        : units.filter((unit) => unit.isActive).map((unit) => unit.id);

      return ids.flatMap((id) => {
        const unit = units.find((row) => row.id === id);

        return unit ? [{ value: unit.id, label: unit.symbol ? `${unit.name} (${unit.symbol})` : unit.name }] : [];
      });
    }, [all.data, linked.data, itemId]);

  return (
    <Select
      aria-label={label}
      dir={i18n.dir()}
      value={value}
      disabled={disabled || (Boolean(itemId) && linked.isPending)}
      placeholder={t("ingredients.chooseUnit")}
      onValueChange={onChange}
      options={options}
    />
  );
}


export function LevelBadge({
  level,
  pct,
}: {
  level: CostLevel | null | undefined;
  pct: string | null | undefined;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  if (!level || pct === null || pct === undefined) return <span className="text-fg-muted">—</span>;

  return <Badge variant={levelTone(level)}>{t(`cost.levels.${level}`, { pct: Number(pct).toFixed(1) })}</Badge>;
}

export function VersionBadge({
  status,
  versionNo,
}: {
  status: VersionStatus;
  versionNo: number;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const tone =
    status === "approved" ? "success" : status === "pending_approval" ? "warning" : "neutral";

  return <Badge variant={tone}>{t(`versions.status.${status}`, { no: versionNo })}</Badge>;
}
