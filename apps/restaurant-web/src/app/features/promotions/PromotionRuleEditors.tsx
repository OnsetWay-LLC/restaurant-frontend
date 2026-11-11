import type {
  ReactNode,
} from "react";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  Switch,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useSegments,
} from "../crm/crm-common";

import {
  useLoyaltyTiers,
} from "../loyalty/loyalty-common";

import {
  BENEFIT_SCOPES,
  BENEFIT_TYPES,
  CHANNELS,
  COMPARE_OPERATORS,
  CONDITION_TYPES,
  GROUP_POLICIES,
  ORDER_TYPES,
  PAYMENT_METHODS,
  SELECTIONS,
  TIER_BASIS,
  TIER_BENEFITS,
  newBenefit,
  tierOptions,
  newCondition,
  newSlot,
  newTier,
  type BenefitValues,
  type ConditionType,
  type ConditionValues,
  type Problems,
  type SlotValues,
  type TierValues,
} from "./promotions.logic";

import {
  useMenuNames,
} from "./promotions-hooks";

import {
  CategoriesPicker,
  ChoicePills,
  ItemsPicker,
  TierPills,
} from "./promotions-ui";

/*
 * ==========================================
 * PROMOTION WIZARD — the rule (PRM §2)
 * ==========================================
 *
 * Conditions (all / any), benefits, tiers and
 * bundle slots. Each row says its problem under
 * itself once the step was tried.
 */
function useDayOptions() {
  const lang = i18n.resolvedLanguage ?? "en";
  const format = new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" });

  return Array.from({ length: 7 }, (_, day) => ({ value: String(day), label: format.format(new Date(Date.UTC(2026, 2, 1 + day))) }));
}

function RowCard({
  title,
  onRemove,
  removeLabel,
  error,
  children,
}: {
  title: string;
  onRemove: () => void;
  removeLabel: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-3 rounded-card border border-border bg-surface p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="type-label text-fg">{title}</h4>
        <IconButton type="button" variant="ghost" size="sm" aria-label={removeLabel} icon={<Trash2 className="text-danger" />} onClick={onRemove} />
      </div>
      {children}
      {error && (
        <p role="alert" className="type-caption text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function NumberInput({
  id,
  label,
  value,
  onChange,
  decimal = false,
  required = false,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  decimal?: boolean;
  required?: boolean;
  hint?: string;
}) {
  return (
    <FormField id={id} label={label} required={required} description={hint}>
      <Input id={id} inputMode={decimal ? "decimal" : "numeric"} dir="ltr" value={value} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

// ---------- conditions ----------
function ConditionValueFields({
  row,
  onChange,
}: {
  row: ConditionValues;
  onChange: (row: ConditionValues) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const { branches } = useBranchContext();
  const segments = useSegments();
  const tiers = useLoyaltyTiers(row.type === "loyalty_tier");
  const days = useDayOptions();
  const set = (patch: Partial<ConditionValues>) => onChange({ ...row, ...patch });
  const operator = (
    <Select
      aria-label={t("rule.operator")}
      dir={i18n.dir()}
      value={row.operator}
      onValueChange={(value) => set({ operator: value as ConditionValues["operator"] })}
      options={COMPARE_OPERATORS.map((value) => ({ value, label: t(`operators.${value}`) }))}
    />
  );

  switch (row.type) {
    case "cart_subtotal":
    case "cart_item_count":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {operator}
          <Input aria-label={t(`conditions.${row.type}`)} inputMode={row.type === "cart_subtotal" ? "decimal" : "numeric"} dir="ltr" value={row.amount} onChange={(event) => set({ amount: event.target.value })} />
        </div>
      );
    case "item_in_cart":
    case "item_quantity":
    case "category_in_cart":
      return (
        <div className="space-y-3">
          {row.type === "category_in_cart" ? (
            <CategoriesPicker id={`${row.key}-ids`} label={t("rule.categories")} value={row.ids} onChange={(ids) => set({ ids })} />
          ) : (
            <ItemsPicker id={`${row.key}-ids`} label={t("rule.items")} value={row.ids} onChange={(ids) => set({ ids })} />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {row.type === "item_quantity" && operator}
            <NumberInput id={`${row.key}-qty`} label={t("rule.minQty")} value={row.minQty} onChange={(minQty) => set({ minQty })} />
          </div>
        </div>
      );
    case "channel":
      return <ChoicePills label={t("conditions.channel")} value={row.ids} onChange={(ids) => set({ ids })} options={CHANNELS.map((value) => ({ value, label: t(`channels.${value}`) }))} />;
    case "order_type":
      return <ChoicePills label={t("conditions.order_type")} value={row.ids} onChange={(ids) => set({ ids })} options={ORDER_TYPES.map((value) => ({ value, label: t(`channels.${value}`) }))} />;
    case "payment_method":
      return <ChoicePills label={t("conditions.payment_method")} value={row.ids} onChange={(ids) => set({ ids })} options={PAYMENT_METHODS.map((value) => ({ value, label: t(`payments.${value}`) }))} />;
    case "branch":
      return <ChoicePills label={t("conditions.branch")} value={row.ids} onChange={(ids) => set({ ids })} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />;
    case "day_of_week":
      return <ChoicePills label={t("conditions.day_of_week")} value={row.ids} onChange={(ids) => set({ ids })} options={days} />;
    case "customer_segment":
      return <ChoicePills label={t("conditions.customer_segment")} value={row.ids} onChange={(ids) => set({ ids })} options={(segments.data ?? []).map((segment) => ({ value: segment.id, label: segment.name }))} />;
    case "loyalty_tier":
      return <TierPills label={t("conditions.loyalty_tier")} value={row.ids} onChange={(ids) => set({ ids })} loading={tiers.isLoading} failed={tiers.isError} options={tierOptions(tiers.data ?? [])} />;
    case "time_range":
    case "date_range":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id={`${row.key}-from`} label={t("rule.from")}>
            <Input id={`${row.key}-from`} type={row.type === "time_range" ? "time" : "date"} dir="ltr" value={row.from} onChange={(event) => set({ from: event.target.value })} />
          </FormField>
          <FormField id={`${row.key}-to`} label={t("rule.to")}>
            <Input id={`${row.key}-to`} type={row.type === "time_range" ? "time" : "date"} dir="ltr" value={row.to} onChange={(event) => set({ to: event.target.value })} />
          </FormField>
        </div>
      );
    case "customer_first_order":
      return (
        <label className="flex items-center justify-between gap-3 type-body-sm text-fg">
          <span>{t("rule.firstOrderOnly")}</span>
          <Switch checked={row.flag} onCheckedChange={(flag) => set({ flag })} />
        </label>
      );
    case "coupon_code":
      return (
        <FormField id={`${row.key}-code`} label={t("rule.couponCode")} description={t("rule.couponCodeHint")}>
          <Input id={`${row.key}-code`} dir="ltr" maxLength={60} value={row.text} onChange={(event) => set({ text: event.target.value.toUpperCase() })} />
        </FormField>
      );
    default:
      return null;
  }
}

export function ConditionsEditor({
  combinator,
  conditions,
  problems,
  tried,
  onChange,
}: {
  combinator: "and" | "or";
  conditions: ConditionValues[];
  problems: Problems;
  tried: boolean;
  onChange: (next: { combinator?: "and" | "or"; conditions?: ConditionValues[] }) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const replace = (row: ConditionValues) => onChange({ conditions: conditions.map((other) => (other.key === row.key ? row : other)) });

  return (
    <div className="space-y-3">
      {conditions.length === 0 ? (
        <p className="rounded-card border border-dashed border-border p-4 text-center type-body-sm text-fg-secondary">{t("rule.noConditions")}</p>
      ) : (
        conditions.length > 1 && (
          <SegmentedControl
            aria-label={t("rule.combinator")}
            dir={i18n.dir()}
            size="sm"
            value={combinator}
            onValueChange={(value) => onChange({ combinator: value as "and" | "or" })}
            options={[
              { value: "and", label: t("rule.all") },
              { value: "or", label: t("rule.any") },
            ]}
          />
        )
      )}
      {conditions.map((row) => (
        <RowCard
          key={row.key}
          title={t(`conditions.${row.type}`)}
          removeLabel={t("rule.removeCondition")}
          onRemove={() => onChange({ conditions: conditions.filter((other) => other.key !== row.key) })}
          error={tried && problems[`condition.${row.key}`] ? t(problems[`condition.${row.key}`] ?? "") : undefined}
        >
          <Select
            aria-label={t("rule.conditionType")}
            dir={i18n.dir()}
            value={row.type}
            onValueChange={(value) => replace({ ...newCondition(value as ConditionType), key: row.key })}
            options={CONDITION_TYPES.map((value) => ({ value, label: t(`conditions.${value}`) }))}
          />
          <ConditionValueFields row={row} onChange={replace} />
        </RowCard>
      ))}
      <Button type="button" variant="outline" size="sm" disabled={conditions.length >= 49} onClick={() => onChange({ conditions: [...conditions, newCondition()] })}>
        <Plus aria-hidden="true" className="size-4" />
        {t("rule.addCondition")}
      </Button>
    </div>
  );
}

// ---------- benefits ----------
function BenefitFields({
  row,
  onChange,
}: {
  row: BenefitValues;
  onChange: (row: BenefitValues) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const set = (patch: Partial<BenefitValues>) => onChange({ ...row, ...patch });
  const id = (name: string) => `${row.key}-${name}`;
  const percentField = <NumberInput id={id("pct")} label={t("benefit.getPercent")} value={row.getPercent} decimal onChange={(getPercent) => set({ getPercent })} />;
  const valueLabel =
    row.benefit_type === "percentage_discount"
      ? t("benefit.percent")
      : row.benefit_type === "points_multiplier"
        ? t("benefit.multiplier")
        : row.benefit_type === "bonus_points"
          ? t("benefit.points")
          : row.benefit_type === "fixed_price"
            ? t("benefit.fixedPrice")
            : t("benefit.amount");
  const showsValue = ["percentage_discount", "fixed_amount_discount", "fixed_price", "points_multiplier", "bonus_points"].includes(row.benefit_type);
  const showsScope = ["percentage_discount", "fixed_amount_discount", "fixed_price"].includes(row.benefit_type);
  const showsTargets = showsScope ? row.scope !== "order" : ["free_item", "bogo", "second_item_discount"].includes(row.benefit_type);

  return (
    <div className="space-y-3">
      {showsScope && (
        <SegmentedControl
          aria-label={t("benefit.scope")}
          dir={i18n.dir()}
          size="sm"
          value={row.scope}
          onValueChange={(value) => set({ scope: value as BenefitValues["scope"] })}
          options={BENEFIT_SCOPES.map((value) => ({ value, label: t(`benefit.scopes.${value}`) }))}
        />
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {showsValue && <NumberInput id={id("value")} label={valueLabel} value={row.value} decimal required onChange={(value) => set({ value })} />}
        {["percentage_discount", "bogo", "second_item_discount", "cross_item"].includes(row.benefit_type) && (
          <NumberInput id={id("max")} label={t("benefit.maxDiscount")} hint={t("benefit.maxDiscountHint")} value={row.maxDiscount} decimal onChange={(maxDiscount) => set({ maxDiscount })} />
        )}
        {row.benefit_type !== "free_delivery" && !row.benefit_type.includes("points") && (
          <NumberInput id={id("per-order")} label={t("benefit.maxPerOrder")} value={row.maxPerOrder} onChange={(maxPerOrder) => set({ maxPerOrder })} />
        )}
      </div>
      {row.benefit_type === "points_multiplier" && <p className="type-caption text-fg-secondary">{t("benefit.multiplierHint")}</p>}
      {row.benefit_type === "bonus_points" && <p className="type-caption text-fg-secondary">{t("benefit.bonusHint")}</p>}

      {row.benefit_type === "bogo" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberInput id={id("buy")} label={t("benefit.buyQty")} value={row.buyQty} onChange={(buyQty) => set({ buyQty })} />
          <NumberInput id={id("get")} label={t("benefit.getQty")} value={row.getQty} onChange={(getQty) => set({ getQty })} />
          {percentField}
          <FormField id={id("sel")} label={t("benefit.selection")}>
            <Select
              aria-label={t("benefit.selection")}
              dir={i18n.dir()}
              value={row.selection}
              onValueChange={(value) => set({ selection: value as BenefitValues["selection"] })}
              options={SELECTIONS.map((value) => ({ value, label: t(`benefit.selections.${value}`) }))}
            />
          </FormField>
          <NumberInput id={id("repeats")} label={t("benefit.maxRepeats")} value={row.maxRepeats} onChange={(maxRepeats) => set({ maxRepeats })} />
        </div>
      )}

      {row.benefit_type === "second_item_discount" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberInput id={id("group")} label={t("benefit.groupSize")} value={row.groupSize} onChange={(groupSize) => set({ groupSize })} />
          <NumberInput id={id("per-group")} label={t("benefit.discountedPerGroup")} value={row.discountedPerGroup} onChange={(discountedPerGroup) => set({ discountedPerGroup })} />
          {percentField}
          <FormField id={id("policy")} label={t("benefit.policy")}>
            <Select
              aria-label={t("benefit.policy")}
              dir={i18n.dir()}
              value={row.policy}
              onValueChange={(value) => set({ policy: value as BenefitValues["policy"] })}
              options={GROUP_POLICIES.map((value) => ({ value, label: t(`benefit.policies.${value}`) }))}
            />
          </FormField>
        </div>
      )}

      {row.benefit_type === "cross_item" && (
        <div className="space-y-3">
          <FormField id={id("trigger")} label={t("benefit.triggerItems")}>
            <ItemsPicker id={id("trigger")} label={t("benefit.triggerItems")} value={row.triggerItemIds} onChange={(triggerItemIds) => set({ triggerItemIds })} />
          </FormField>
          <FormField id={id("grant")} label={t("benefit.grantItems")}>
            <ItemsPicker id={id("grant")} label={t("benefit.grantItems")} value={row.itemIds} onChange={(itemIds) => set({ itemIds })} />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-3">
            <NumberInput id={id("tmin")} label={t("benefit.triggerMinQty")} value={row.triggerMinQty} onChange={(triggerMinQty) => set({ triggerMinQty })} />
            <NumberInput id={id("gqty")} label={t("benefit.grantQty")} value={row.grantQty} onChange={(grantQty) => set({ grantQty })} />
            {percentField}
          </div>
        </div>
      )}

      {row.benefit_type === "free_item" && <NumberInput id={id("qty")} label={t("benefit.quantity")} value={row.quantity} onChange={(quantity) => set({ quantity })} />}
      {row.benefit_type === "free_item" && <p className="type-caption text-fg-secondary">{t("benefit.giftHint")}</p>}

      {row.benefit_type === "free_delivery" && <NumberInput id={id("fee")} label={t("benefit.maxCoveredFee")} hint={t("benefit.maxCoveredFeeHint")} value={row.maxCoveredFee} decimal onChange={(maxCoveredFee) => set({ maxCoveredFee })} />}

      {showsTargets && (
        <div className="grid gap-3 lg:grid-cols-2">
          <FormField id={id("items")} label={row.benefit_type === "free_item" ? t("benefit.giftItems") : t("benefit.targetItems")}>
            <ItemsPicker id={id("items")} label={t("benefit.targetItems")} value={row.itemIds} onChange={(itemIds) => set({ itemIds })} />
          </FormField>
          {row.benefit_type !== "free_item" && (
            <FormField id={id("cats")} label={t("benefit.targetCategories")}>
              <CategoriesPicker id={id("cats")} label={t("benefit.targetCategories")} value={row.categoryIds} onChange={(categoryIds) => set({ categoryIds })} />
            </FormField>
          )}
        </div>
      )}
    </div>
  );
}

export function BenefitsEditor({
  benefits,
  problems,
  tried,
  onChange,
}: {
  benefits: BenefitValues[];
  problems: Problems;
  tried: boolean;
  onChange: (benefits: BenefitValues[]) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const replace = (row: BenefitValues) => onChange(benefits.map((other) => (other.key === row.key ? row : other)));

  return (
    <div className="space-y-3">
      {benefits.map((row) => (
        <RowCard
          key={row.key}
          title={t(`benefitTypes.${row.benefit_type}`)}
          removeLabel={t("benefit.remove")}
          onRemove={() => onChange(benefits.filter((other) => other.key !== row.key))}
          error={tried && problems[`benefit.${row.key}`] ? t(problems[`benefit.${row.key}`] ?? "") : undefined}
        >
          <Select
            aria-label={t("benefit.type")}
            dir={i18n.dir()}
            value={row.benefit_type}
            onValueChange={(value) => replace({ ...newBenefit(value as BenefitValues["benefit_type"]), key: row.key })}
            options={BENEFIT_TYPES.map((value) => ({ value, label: t(`benefitTypes.${value}`) }))}
          />
          <BenefitFields row={row} onChange={replace} />
        </RowCard>
      ))}
      <Button type="button" variant="outline" size="sm" disabled={benefits.length >= 20} onClick={() => onChange([...benefits, newBenefit()])}>
        <Plus aria-hidden="true" className="size-4" />
        {t("benefit.add")}
      </Button>
    </div>
  );
}

// ---------- tiers ----------
export function TiersEditor({
  tiers,
  problems,
  tried,
  onChange,
}: {
  tiers: TierValues[];
  problems: Problems;
  tried: boolean;
  onChange: (tiers: TierValues[]) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const replace = (row: TierValues) => onChange(tiers.map((other) => (other.key === row.key ? row : other)));

  return (
    <div className="space-y-3">
      {tiers.map((row, index) => (
        <RowCard
          key={row.key}
          title={t("tiers.tierNo", { no: index + 1 })}
          removeLabel={t("tiers.remove")}
          onRemove={() => onChange(tiers.filter((other) => other.key !== row.key))}
          error={tried && problems[`tier.${row.key}`] ? t(problems[`tier.${row.key}`] ?? "") : undefined}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <NumberInput id={`${row.key}-min`} label={t("tiers.minAmount")} required decimal value={row.min_amount} onChange={(min_amount) => replace({ ...row, min_amount })} />
            <FormField id={`${row.key}-type`} label={t("tiers.benefit")}>
              <Select
                aria-label={t("tiers.benefit")}
                dir={i18n.dir()}
                value={row.benefit_type}
                onValueChange={(value) => replace({ ...row, benefit_type: value as TierValues["benefit_type"] })}
                options={TIER_BENEFITS.map((value) => ({ value, label: t(`benefitTypes.${value}`) }))}
              />
            </FormField>
            {row.benefit_type !== "free_delivery" && (
              <NumberInput id={`${row.key}-value`} label={row.benefit_type === "percentage_discount" ? t("benefit.percent") : t("benefit.amount")} decimal required value={row.value} onChange={(value) => replace({ ...row, value })} />
            )}
            <FormField id={`${row.key}-basis`} label={t("tiers.basis")}>
              <Select
                aria-label={t("tiers.basis")}
                dir={i18n.dir()}
                value={row.basis}
                onValueChange={(value) => replace({ ...row, basis: value as TierValues["basis"] })}
                options={TIER_BASIS.map((value) => ({ value, label: t(`tiers.bases.${value}`) }))}
              />
            </FormField>
          </div>
        </RowCard>
      ))}
      {tried && problems.tiers && (
        <p role="alert" className="type-caption text-danger">
          {t(problems.tiers)}
        </p>
      )}
      <Button type="button" variant="outline" size="sm" disabled={tiers.length >= 20} onClick={() => onChange([...tiers, newTier()])}>
        <Plus aria-hidden="true" className="size-4" />
        {t("tiers.add")}
      </Button>
    </div>
  );
}

// ---------- bundle slots ----------
export function SlotsEditor({
  slots,
  problems,
  tried,
  onChange,
}: {
  slots: SlotValues[];
  problems: Problems;
  tried: boolean;
  onChange: (slots: SlotValues[]) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const replace = (row: SlotValues) => onChange(slots.map((other) => (other.key === row.key ? row : other)));

  return (
    <div className="space-y-3">
      {slots.map((row, index) => (
        <RowCard
          key={row.key}
          title={t("slots.slotNo", { no: index + 1 })}
          removeLabel={t("slots.remove")}
          onRemove={() => onChange(slots.filter((other) => other.key !== row.key))}
          error={tried && problems[`slot.${row.key}`] ? t(problems[`slot.${row.key}`] ?? "") : undefined}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id={`${row.key}-ar`} label={t("slots.nameAr")} required>
              <Input id={`${row.key}-ar`} maxLength={150} value={row.name_ar} onChange={(event) => replace({ ...row, name_ar: event.target.value })} />
            </FormField>
            <FormField id={`${row.key}-en`} label={t("slots.nameEn")}>
              <Input id={`${row.key}-en`} maxLength={150} dir="ltr" value={row.name_en} onChange={(event) => replace({ ...row, name_en: event.target.value })} />
            </FormField>
            <NumberInput id={`${row.key}-qty`} label={t("slots.requiredQty")} value={row.required_qty} onChange={(required_qty) => replace({ ...row, required_qty })} />
            <label className="flex items-center justify-between gap-3 self-end rounded-control border border-border p-3 type-body-sm text-fg">
              <span>{t("slots.mandatory")}</span>
              <Switch checked={row.is_mandatory} onCheckedChange={(is_mandatory) => replace({ ...row, is_mandatory })} />
            </label>
          </div>
          <FormField id={`${row.key}-items`} label={t("slots.items")}>
            <ItemsPicker
              id={`${row.key}-items`}
              label={t("slots.items")}
              value={row.items.map((item) => item.menu_item_id)}
              onChange={(ids) => replace({ ...row, items: ids.map((id) => row.items.find((item) => item.menu_item_id === id) ?? { menu_item_id: id, upcharge: "" }) })}
            />
          </FormField>
          {row.items.length > 0 && <UpchargeList row={row} onChange={replace} />}
        </RowCard>
      ))}
      {tried && problems.slots && (
        <p role="alert" className="type-caption text-danger">
          {t(problems.slots)}
        </p>
      )}
      <Button type="button" variant="outline" size="sm" disabled={slots.length >= 10} onClick={() => onChange([...slots, newSlot()])}>
        <Plus aria-hidden="true" className="size-4" />
        {t("slots.add")}
      </Button>
    </div>
  );
}

function UpchargeList({
  row,
  onChange,
}: {
  row: SlotValues;
  onChange: (row: SlotValues) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const names = useMenuNames().item;

  return (
    <details className="rounded-control border border-border p-3">
      <summary className="cursor-pointer type-label text-fg">{t("slots.upcharges")}</summary>
      <ul className="mt-3 space-y-2">
        {row.items.map((item) => (
          <li key={item.menu_item_id} className="flex items-center justify-between gap-3">
            <bdi className="min-w-0 truncate type-body-sm text-fg">{names(item.menu_item_id)}</bdi>
            <Input
              aria-label={t("slots.upchargeFor", { name: names(item.menu_item_id) })}
              className="w-28"
              inputMode="decimal"
              dir="ltr"
              placeholder="0"
              value={item.upcharge}
              onChange={(event) => onChange({ ...row, items: row.items.map((other) => (other.menu_item_id === item.menu_item_id ? { ...other, upcharge: event.target.value } : other)) })}
            />
          </li>
        ))}
      </ul>
    </details>
  );
}
