import {
  useState,
} from "react";

import {
  Gift,
  Pencil,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  CheckboxList,
  Combobox,
  ConfirmDialog,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useItems,
} from "../menu/items/items";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  LOY,
  useDisableReward,
  useLoyaltyTiers,
  useRewards,
  useSaveReward,
  type Reward,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  EMPTY_REWARD,
  hasProblems,
  REWARD_TYPES,
  rewardBody,
  rewardProblems,
  rewardValuesOf,
  rewardWindow,
  type RewardType,
  type RewardValues,
} from "./loyalty-logic";

import {
  usePoints,
} from "./loyalty-hooks";

const LIMIT = 50;

function ItemField({
  value,
  label,
  invalid,
  onPick,
}: {
  value: string;
  label: string;
  invalid: boolean;
  onPick: (id: string, name: string) => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const items = useItems({ search: term || undefined, status: "active", limit: 20 });
  const rows = items.data?.items ?? [];

  return (
    <Combobox
      id="loy-reward-item"
      aria-label={t("rewards.item")}
      value={value}
      selectedLabel={label || undefined}
      isInvalid={invalid}
      isLoading={items.isFetching}
      placeholder={t("rewards.pickItem")}
      emptyLabel={t("rewards.noItems")}
      onQueryChange={setSearch}
      onValueChange={(id) => onPick(id, rows.find((row) => row.id === id)?.name ?? "")}
      options={rows.map((row) => ({ value: row.id, label: row.name, description: row.category_name ?? undefined }))}
    />
  );
}

function RewardSheet({
  reward,
  onClose,
}: {
  reward: Reward | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const { branches } = useBranchContext();
  const tiers = useLoyaltyTiers();
  const save = useSaveReward();
  const initial = reward ? rewardValuesOf(reward) : EMPTY_REWARD;
  const [values, setValues] = useState<RewardValues>(initial);
  const [tried, setTried] = useState(false);
  const problems = rewardProblems(values);
  const shown = (key: keyof RewardValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = (patch: Partial<RewardValues>) => setValues({ ...values, ...patch });

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={reward ? t("rewards.edit") : t("rewards.add")}
      description={t("rewards.sheetHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(initial)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (hasProblems(problems)) return;

        try {
          await save.mutateAsync({ id: reward?.id, body: rewardBody(values, Boolean(reward)) });
          toast.success(t("rewards.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="loy-reward-name" label={t("rewards.name")} required error={shown("name")}>
        <Input id="loy-reward-name" maxLength={120} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>
      <FormField id="loy-reward-description" label={t("rewards.descriptionField")} error={shown("description")}>
        <Textarea id="loy-reward-description" rows={2} maxLength={500} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>
      <FormField id="loy-reward-cost" label={t("rewards.cost")} required error={shown("points_cost")}>
        <Input id="loy-reward-cost" inputMode="numeric" dir="ltr" value={values.points_cost} onChange={(event) => set({ points_cost: event.target.value })} />
      </FormField>
      <FormField id="loy-reward-type" label={t("rewards.type")} description={reward ? t("rewards.typeLocked") : undefined}>
        <SegmentedControl
          aria-label={t("rewards.type")}
          dir={i18n.dir()}
          value={values.reward_type}
          disabled={Boolean(reward)}
          onValueChange={(value) => set({ reward_type: value as RewardType })}
          options={REWARD_TYPES.map((value) => ({ value, label: t(`rewards.types.${value}`) }))}
        />
      </FormField>
      {values.reward_type === "menu_item" ? (
        <FormField id="loy-reward-item" label={t("rewards.item")} description={t("rewards.itemHint")} required error={shown("menu_item_id")}>
          <ItemField value={values.menu_item_id} label={values.menu_item_name} invalid={Boolean(shown("menu_item_id"))} onPick={(id, name) => set({ menu_item_id: id, menu_item_name: name })} />
        </FormField>
      ) : (
        <FormField id="loy-reward-value" label={t(values.reward_type === "discount_percent" ? "rewards.percent" : "rewards.amount")} required error={shown("discount_value")}>
          <Input id="loy-reward-value" inputMode="decimal" dir="ltr" value={values.discount_value} onChange={(event) => set({ discount_value: event.target.value })} />
        </FormField>
      )}
      <FormField id="loy-reward-branches" label={t("rewards.branches")} description={t("rewards.branchesHint")} error={shown("branch_ids")}>
        <CheckboxList aria-label={t("rewards.branches")} value={values.branch_ids} onValueChange={(branch_ids) => set({ branch_ids })} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />
      </FormField>
      <FormField id="loy-reward-tier" label={t("rewards.minTier")} description={t("rewards.minTierHint")}>
        <Select
          aria-label={t("rewards.minTier")}
          dir={i18n.dir()}
          value={values.min_tier_id || "none"}
          onValueChange={(value) => set({ min_tier_id: value === "none" ? "" : value })}
          options={[{ value: "none", label: t("rewards.anyTier") }, ...(tiers.data ?? []).map((row) => ({ value: row.tier_id ?? row.id ?? "", label: row.name ?? row.tier_name ?? "—" }))]}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="loy-reward-from" label={t("rewards.validFrom")} error={shown("valid_from")}>
          <Input id="loy-reward-from" type="date" value={values.valid_from} onChange={(event) => set({ valid_from: event.target.value })} />
        </FormField>
        <FormField id="loy-reward-to" label={t("rewards.validTo")} error={shown("valid_to")}>
          <Input id="loy-reward-to" type="date" value={values.valid_to} onChange={(event) => set({ valid_to: event.target.value })} />
        </FormField>
      </div>
      {reward && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          {t("common.active")}
          <Switch checked={values.is_active} onCheckedChange={(is_active) => set({ is_active })} />
        </label>
      )}
    </FormSheet>
  );
}

const WINDOW_TONE = { active: "success", scheduled: "info", ended: "neutral", inactive: "neutral" } as const;

/*
 * ==========================================
 * REWARDS — /loyalty/rewards (§2)
 * ==========================================
 *
 * What points can buy: a free item or a
 * discount, for some branches and tiers, inside
 * dates. Removing a reward disables it.
 */
export function LoyaltyRewardsPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const points = usePoints();
  const showError = useLoyErrorToast();
  const canManage = useCan(LOY.rewardManage);
  const list = useListUrlState(["active"]);
  const activeOnly = list.filters.active === "1";
  const query = useRewards({ active: activeOnly || undefined, page: list.page, limit: LIMIT });
  const disable = useDisableReward();
  const [editing, setEditing] = useState<Reward | "new" | null>(null);
  const [disabling, setDisabling] = useState<Reward | null>(null);
  const term = list.search.trim().toLocaleLowerCase();
  const rows = (query.data?.items ?? []).filter((row) => !term || row.name.toLocaleLowerCase().includes(term));

  const valueText = (row: Reward) =>
    row.reward_type === "menu_item"
      ? (row.menu_item_name ?? t("rewards.types.menu_item"))
      : row.reward_type === "discount_percent"
        ? t("rewards.percentOff", { value: Number(row.discount_value ?? 0) })
        : t("rewards.amountOff", { value: format(row.discount_value ?? "0") });

  return (
    <>
      <ListPageTemplate
        title={t("rewards.title")}
        description={t("rewards.description")}
        total={query.data?.total}
        primaryAction={
          canManage ? (
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("rewards.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("rewards.search") }}
        filters={
          <Select
            aria-label={t("common.status")}
            dir={i18n.dir()}
            value={activeOnly ? "1" : "all"}
            onValueChange={(value) => list.setFilter("active", value === "all" ? null : value)}
            options={[{ value: "all", label: t("rewards.all") }, { value: "1", label: t("rewards.activeOnly") }]}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || activeOnly)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Gift aria-hidden="true" className="size-6" />, title: t("rewards.empty"), description: t("rewards.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("rewards.name")}</TableHead>
                <TableHead>{t("rewards.what")}</TableHead>
                <TableHead className="text-end">{t("rewards.cost")}</TableHead>
                <TableHead>{t("rewards.dates")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canManage && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const window = rewardWindow(row);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="block font-semibold text-fg"><bdi>{row.name}</bdi></span>
                      {row.description && <span className="block max-w-sm truncate type-caption text-fg-secondary">{row.description}</span>}
                      {row.min_tier_name && <span className="block type-caption text-fg-secondary">{t("rewards.fromTier", { tier: row.min_tier_name })}</span>}
                    </TableCell>
                    <TableCell>{valueText(row)}</TableCell>
                    <TableCell className="text-end tabular-nums">{t("common.pointsCount", { count: row.points_cost, value: points(row.points_cost) })}</TableCell>
                    <TableCell className="type-caption">
                      {row.valid_from || row.valid_to ? `${row.valid_from ? formatDate(row.valid_from, language) : "…"} – ${row.valid_to ? formatDate(row.valid_to, language) : "…"}` : t("rewards.always")}
                    </TableCell>
                    <TableCell><Badge variant={WINDOW_TONE[window]}>{t(`rewards.windows.${window}`)}</Badge></TableCell>
                    {canManage && (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <IconButton size="sm" variant="ghost" icon={<Pencil className="size-4" />} aria-label={t("common.edit")} onClick={() => setEditing(row)} />
                          {row.is_active && (
                            <Button size="sm" variant="ghost" className="text-danger" onClick={() => setDisabling(row)}>
                              {t("rewards.disable")}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <RewardSheet reward={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {disabling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDisabling(null)}
          title={t("rewards.disableTitle")}
          description={t("rewards.disableHint", { name: disabling.name })}
          cancelLabel={t("common.back")}
          confirmLabel={t("rewards.disable")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await disable.mutateAsync(disabling.id);
            toast.success(t("rewards.disabled"));
            setDisabling(null);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
