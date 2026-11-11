import {
  useState,
} from "react";

import {
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  FormField,
  IconButton,
  Input,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../../lib/use-debounced-value";

import {
  pickName,
  SHORT_NAME_MAX,
} from "../menu-common";

import {
  NamesFields,
} from "../menu-ui";

import {
  useItems,
} from "../items/items";

import {
  emptySlot,
  nextKey,
  slotProblem,
  type SlotValues,
} from "./combos";

/*
 * ==========================================
 * COMBO SLOTS — groups of items to pick from
 * ==========================================
 *
 * Each slot: its name per menu language, how
 * many to pick (min–max; 0 = optional), and its
 * items with their price difference.
 */
export function ComboSlotsEditor({
  slots,
  languages,
  branchId,
  currency,
  showProblems,
  publishing,
  readOnly,
  onChange,
  onRemoveSaved,
}: {
  slots: readonly SlotValues[];
  languages: readonly string[];
  branchId: string;
  currency: string;
  showProblems: boolean;
  publishing: boolean;
  readOnly: boolean;
  onChange: (slots: SlotValues[]) => void;
  onRemoveSaved: (slotId: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const patch =
    (key: string, change: Partial<SlotValues>) => onChange(slots.map((slot) => (slot.key === key ? { ...slot, ...change } : slot)));

  const move =
    (index: number, direction: -1 | 1) => {
      const next = [...slots];
      const target = index + direction;

      if (target < 0 || target >= next.length) return;

      [next[index], next[target]] = [next[target], next[index]];
      onChange(next);
    };

  return (
    <div className="space-y-4">
      {slots.length === 0 && <p className="type-body-sm text-fg-secondary">{t("combos.noSlots")}</p>}
      {slots.map((slot, index) => {
        const problem = showProblems ? slotProblem(slot, languages, publishing) : null;

        return (
          <fieldset
            key={slot.key}
            className={`space-y-3 rounded-card border p-3 sm:p-4 ${problem ? "border-danger" : "border-border"}`}
          >
            <legend className="sr-only">{t("combos.slotNo", { no: index + 1 })}</legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Badge variant="neutral">{t("combos.slotNo", { no: index + 1 })}</Badge>
                <span className="type-caption text-fg-secondary">{Number(slot.min) > 0 ? t("combos.required") : t("combos.optional")}</span>
              </span>
              {!readOnly && (
                <span className="flex gap-1">
                  <IconButton
                    type="button"
                    variant="ghost"
                    aria-label={t("combos.moveUp")}
                    icon={<ArrowUp />}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  />
                  <IconButton
                    type="button"
                    variant="ghost"
                    aria-label={t("combos.moveDown")}
                    icon={<ArrowDown />}
                    disabled={index === slots.length - 1}
                    onClick={() => move(index, 1)}
                  />
                  <IconButton
                    type="button"
                    variant="ghost"
                    aria-label={t("combos.removeSlot")}
                    icon={<Trash2 />}
                    onClick={() => {
                      if (slot.id) onRemoveSaved(slot.id);
                      onChange(slots.filter((other) => other.key !== slot.key));
                    }}
                  />
                </span>
              )}
            </div>

            <NamesFields
              id={`${slot.key}-name`}
              label={t("combos.slotName")}
              value={slot.names}
              languages={languages}
              max={SHORT_NAME_MAX}
              error={problem === "name" ? t("shared.errors.primaryName") : undefined}
              onChange={(names) => patch(slot.key, { names })}
            />

            <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
              <FormField
                id={`${slot.key}-min`}
                label={t("combos.minSelect")}
                className="gap-1"
              >
                <Input
                  id={`${slot.key}-min`}
                  inputMode="numeric"
                  dir="ltr"
                  maxLength={3}
                  isInvalid={problem === "range"}
                  value={slot.min}
                  onChange={(event) => patch(slot.key, { min: event.target.value.replace(/\D/g, "") })}
                />
              </FormField>
              <FormField
                id={`${slot.key}-max`}
                label={t("combos.maxSelect")}
                className="gap-1"
              >
                <Input
                  id={`${slot.key}-max`}
                  inputMode="numeric"
                  dir="ltr"
                  maxLength={3}
                  isInvalid={problem === "range"}
                  value={slot.max}
                  onChange={(event) => patch(slot.key, { max: event.target.value.replace(/\D/g, "") })}
                />
              </FormField>
            </div>
            <p className="type-caption text-fg-secondary">{t("combos.rangeHint")}</p>

            <div className="space-y-2">
              <p className="type-body-sm font-semibold text-fg">{t("combos.slotItems")}</p>
              {slot.items.length === 0 && <p className="type-caption text-fg-secondary">{t("combos.noSlotItems")}</p>}
              <ul className="space-y-2">
                {slot.items.map((row) => (
                  <li
                    key={row.key}
                    className="flex flex-wrap items-center gap-2 rounded-control bg-surface-muted p-2"
                  >
                    <bdi className="min-w-32 flex-1 type-body-sm text-fg">{row.name}</bdi>
                    <label className="flex items-center gap-2 type-caption text-fg-secondary">
                      {t("combos.priceDelta", { currency })}
                      <Input
                        inputMode="decimal"
                        dir="ltr"
                        className="w-24"
                        value={row.delta}
                        onChange={(event) => patch(slot.key, { items: slot.items.map((other) => (other.key === row.key ? { ...other, delta: event.target.value } : other)) })}
                      />
                    </label>
                    {!readOnly && (
                      <IconButton
                        type="button"
                        variant="ghost"
                        aria-label={t("combos.removeSlotItem", { name: row.name })}
                        icon={<Trash2 />}
                        onClick={() => patch(slot.key, { items: slot.items.filter((other) => other.key !== row.key) })}
                      />
                    )}
                  </li>
                ))}
              </ul>
              {!readOnly && (
                <SlotItemPicker
                  branchId={branchId}
                  taken={slot.items.map((row) => row.itemId)}
                  onPick={(itemId, name) => patch(slot.key, { items: [...slot.items, { key: nextKey("slot-item"), itemId, name, delta: "0", savedDelta: null }] })}
                />
              )}
              <p className="type-caption text-fg-secondary">{t("combos.deltaHint")}</p>
            </div>

            {problem && problem !== "name" && <p className="type-caption text-danger">{t(`combos.slotProblems.${problem}`, { count: Math.max(Number(slot.min) || 0, 1) })}</p>}
          </fieldset>
        );
      })}

      {!readOnly && (
        <Button
          type="button"
          variant="outline"
          onClick={() => onChange([...slots, emptySlot()])}
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("combos.addSlot")}
        </Button>
      )}
    </div>
  );
}

/*
 * Active items the combo may hold: the whole
 * restaurant's, plus the combo's branch's
 * (MNU §9 rule 3).
 */
function SlotItemPicker({
  branchId,
  taken,
  onPick,
}: {
  branchId: string;
  taken: readonly string[];
  onPick: (itemId: string, name: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const [
    search,
    setSearch,
  ] =
    useState("");

  const term =
    useDebouncedValue(search);

  const query =
    useItems({ search: term.trim() || undefined, status: "active", limit: 50 });

  const rows =
    (query.data?.items ?? []).filter((item) => !taken.includes(item.id) && (item.branch_id === null || item.branch_id === branchId));

  return (
    <Combobox
      aria-label={t("combos.addSlotItem")}
      value=""
      placeholder={t("combos.addSlotItem")}
      emptyLabel={t("combos.noItemsFound")}
      isLoading={query.isFetching}
      onQueryChange={setSearch}
      onValueChange={(id) => {
        const item = rows.find((row) => row.id === id);

        if (item) onPick(item.id, pickName(item, language));
      }}
      options={rows.map((item) => ({ value: item.id, label: pickName(item, language), description: item.category_name ?? undefined }))}
    />
  );
}
