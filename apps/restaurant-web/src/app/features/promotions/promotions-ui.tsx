import {
  useState,
  type ReactNode,
} from "react";

import {
  X,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  CheckboxList,
  ChoiceChip,
  Combobox,
  Select,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  useItems,
} from "../menu/items/items";

import {
  pickName,
} from "../menu/menu-common";

import {
  usePromotions,
} from "./promotions-common";

import {
  language,
  useMenuNames,
} from "./promotions-hooks";

import {
  promoName,
  statusTone,
  toggleIn,
} from "./promotions.logic";

/*
 * ==========================================
 * PROMOTIONS — SHARED PIECES
 * ==========================================
 */
export function StatusBadge({
  status,
}: {
  status: string | null | undefined;
}) {
  const { t } = useTranslation("restaurant/promotions");

  if (!status) return null;

  return <Badge variant={statusTone(status)}>{t(`status.${status}`, { defaultValue: status })}</Badge>;
}

function Chips({
  ids,
  name,
  onRemove,
  disabled,
}: {
  ids: readonly string[];
  name: (id: string) => string;
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("restaurant/promotions");

  if (!ids.length) return null;

  return (
    <ul className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <li key={id} className="inline-flex items-center gap-1 rounded-chip border border-border bg-surface-muted py-1 ps-3 pe-1 type-caption text-fg">
          <bdi>{name(id)}</bdi>
          {!disabled && (
            <button type="button" className="inline-flex size-6 items-center justify-center rounded-full hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" aria-label={t("common.removeName", { name: name(id) })} onClick={() => onRemove(id)}>
              <X aria-hidden="true" className="size-3.5" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/*
 * Pick menu items by name (search), shown as
 * chips.
 */
export function ItemsPicker({
  id,
  value,
  onChange,
  invalid,
  label,
  max = 200,
}: {
  id: string;
  value: readonly string[];
  onChange: (ids: string[]) => void;
  invalid?: boolean;
  label: string;
  max?: number;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const query = useItems({ search: term || undefined, limit: 30 });
  const names = useMenuNames();
  const lang = language();
  const rows = (query.data?.items ?? []).filter((item) => !value.includes(item.id));

  return (
    <div className="space-y-2">
      <Combobox
        id={id}
        aria-label={label}
        value=""
        isInvalid={invalid}
        disabled={value.length >= max}
        placeholder={t("picker.items")}
        emptyLabel={t("picker.noItems")}
        isLoading={query.isFetching}
        onQueryChange={setSearch}
        onValueChange={(next) => {
          if (next) onChange([...value, next]);
        }}
        options={rows.map((item) => ({ value: item.id, label: pickName(item, lang), description: item.category_name ?? undefined }))}
      />
      <Chips ids={value} name={names.item} onRemove={(item) => onChange(value.filter((other) => other !== item))} />
    </div>
  );
}

export function CategoriesPicker({
  id,
  value,
  onChange,
  invalid,
  label,
}: {
  id: string;
  value: readonly string[];
  onChange: (ids: string[]) => void;
  invalid?: boolean;
  label: string;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const names = useMenuNames();
  const lang = language();
  const rows = names.categories.filter((row) => !value.includes(row.id));

  return (
    <div className="space-y-2">
      <Combobox
        id={id}
        aria-label={label}
        value=""
        isInvalid={invalid}
        placeholder={t("picker.categories")}
        emptyLabel={t("picker.noCategories")}
        onValueChange={(next) => {
          if (next) onChange([...value, next]);
        }}
        options={rows.map((row) => ({ value: row.id, label: pickName(row, lang) }))}
      />
      <Chips ids={value} name={names.category} onRemove={(row) => onChange(value.filter((other) => other !== row))} />
    </div>
  );
}

/*
 * Several branches (checkbox list).
 */
export function BranchesPicker({
  value,
  onChange,
  label,
  invalid,
}: {
  value: readonly string[];
  onChange: (ids: string[]) => void;
  label: string;
  invalid?: boolean;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const { branches } = useBranchContext();

  return (
    <CheckboxList
      aria-label={label}
      isInvalid={invalid}
      selectAllLabel={t("common.selectAll")}
      value={[...value]}
      onValueChange={onChange}
      options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
    />
  );
}

/*
 * Pills for a fixed list (channels, order types,
 * payment methods, days).
 */
export function ChoicePills({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: string; label: string }[];
  value: readonly string[];
  onChange: (next: string[]) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <ChoiceChip key={option.value} selected={value.includes(option.value)} onClick={() => onChange(toggleIn(value, option.value))}>
          {option.label}
        </ChoiceChip>
      ))}
    </div>
  );
}

/*
 * PRM §2 loyalty_tier: the loyalty tiers as
 * pills (GET /loyalty/tiers), with the
 * loading / failed / empty states.
 */
export function TierPills({
  options,
  value,
  onChange,
  label,
  loading,
  failed,
}: {
  options: readonly { value: string; label: string }[];
  value: readonly string[];
  onChange: (next: string[]) => void;
  label: string;
  loading?: boolean;
  failed?: boolean;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const known = new Set(options.map((option) => option.value));
  const unknown = value.filter((id) => !known.has(id)).length;

  if (loading) return <p className="type-caption text-fg-secondary">{t("loyaltyTiers.loading")}</p>;
  if (failed) return <p className="type-caption text-danger">{t("loyaltyTiers.failed")}</p>;
  if (!options.length) return <p className="type-caption text-fg-secondary">{t("loyaltyTiers.none")}</p>;

  return (
    <div className="space-y-2">
      <ChoicePills label={label} value={value} onChange={onChange} options={options} />
      {unknown > 0 && <p className="type-caption text-fg-secondary">{t("loyaltyTiers.unknown", { count: unknown })}</p>}
    </div>
  );
}

/*
 * One promotion from the list, by name; the
 * value is its code or id (never shown).
 */
export function PromotionSelect({
  value,
  onChange,
  label,
  by = "code",
  invalid,
  statuses,
  allowAll,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  by?: "code" | "id";
  invalid?: boolean;
  statuses?: readonly string[];
  allowAll?: string;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const query = usePromotions({ limit: 200 });
  const lang = language();
  const seen = new Set<string>();
  const options = (query.data?.items ?? [])
    .filter((row) => !statuses || statuses.includes(row.status))
    .filter((row) => {
      const key = by === "code" ? row.code : row.id;

      if (seen.has(key)) return false;
      seen.add(key);

      return true;
    })
    .map((row) => ({ value: by === "code" ? row.code : row.id, label: promoName(row, lang) }));

  return (
    <Select
      aria-label={label}
      dir={i18n.dir()}
      value={value || (allowAll ? "all" : undefined)}
      isInvalid={invalid}
      placeholder={t("picker.promotion")}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
      options={allowAll ? [{ value: "all", label: allowAll }, ...options] : options}
    />
  );
}

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <p className="type-caption text-fg-secondary">{label}</p>
      <p className="mt-1 type-section-title text-fg tabular-nums">{value}</p>
      {hint && <p className="mt-1 type-caption text-fg-secondary">{hint}</p>}
    </div>
  );
}

export {
  EmptyLine,
  TablePager,
  TableScroll,
} from "../crm/crm-ui";
